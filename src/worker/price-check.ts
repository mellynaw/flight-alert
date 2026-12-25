import type { Route, User } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { ALERT_QUIET_DAYS, alertMessage, decideAlert } from "@/lib/alerts";
import { addDays, today } from "@/lib/dates";
import { searchFlights, type FlightResult } from "@/lib/flights/client";
import { sampleDates, sampleRoundTripPairs } from "@/lib/flights/sampler";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";

type RouteWithUser = Route & { user: User };

function datesToSearch(
  route: Route,
  now: Date
): Array<{ outboundDate: string; returnDate?: string }> {
  // O período pode já ter começado: não adianta procurar voo em dia que passou.
  const start = today(now);
  const later = (date: Date) => (date < start ? start : date);
  const outFrom = later(route.outboundFrom);

  if (route.tripType === "ONE_WAY") {
    return sampleDates(outFrom, route.outboundTo, undefined, route.checkCount).map(
      (outboundDate) => ({ outboundDate })
    );
  }
  if (!route.returnFrom || !route.returnTo) return [];
  return sampleRoundTripPairs(
    outFrom,
    route.outboundTo,
    later(route.returnFrom),
    route.returnTo,
    undefined,
    route.checkCount
  );
}

async function lowestRecentAlert(routeId: string, now: Date): Promise<number | null> {
  const { _min } = await prisma.alert.aggregate({
    where: { routeId, deliveryStatus: "SENT", sentAt: { gte: addDays(now, -ALERT_QUIET_DAYS) } },
    _min: { priceFound: true },
  });
  return _min.priceFound === null ? null : Number(_min.priceFound);
}

export async function checkRoute(route: RouteWithUser, now: Date = new Date()): Promise<void> {
  let best: FlightResult | null = null;
  for (const dates of datesToSearch(route, now)) {
    const result = await searchFlights({
      originCode: route.originCode,
      destinationCode: route.destinationCode,
      ...dates,
    });
    if (result && (!best || result.price < best.price)) best = result;
  }

  // Avança mesmo sem resultado, para o próximo ciclo tentar outras datas.
  await prisma.route.update({
    where: { id: route.id },
    data: { checkCount: { increment: 1 } },
  });
  if (!best) return;

  const priceCheck = await prisma.priceCheck.create({
    data: { routeId: route.id, lowestPrice: best.price },
  });

  const lowestRecent = await lowestRecentAlert(route.id, now);
  if (decideAlert(best.price, Number(route.priceThreshold), lowestRecent) !== "notify") return;

  let deliveryStatus: "SENT" | "FAILED" = "SENT";
  try {
    await sendWhatsAppMessage(route.user.phone, alertMessage(route, best));
  } catch (err) {
    console.error(`[price-check] Falha no WhatsApp, rota ${route.id}:`, err);
    deliveryStatus = "FAILED";
  }

  await prisma.alert.create({
    data: {
      routeId: route.id,
      priceCheckId: priceCheck.id,
      priceFound: best.price,
      airline: best.airline,
      departureDate: new Date(best.departureDate),
      returnDate: best.returnDate ? new Date(best.returnDate) : null,
      bookingLink: best.bookingLink,
      deliveryStatus,
    },
  });
}

export async function runPriceChecks(): Promise<void> {
  const routes = await prisma.route.findMany({
    where: { status: "ACTIVE", user: { status: "ACTIVE" } },
    include: { user: true },
  });
  console.log(`[price-check] ${routes.length} rota(s) ativa(s)`);

  for (const route of routes) {
    try {
      await checkRoute(route);
    } catch (err) {
      console.error(`[price-check] Erro na rota ${route.id}:`, err);
    }
  }
}
