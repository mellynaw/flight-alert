import type { Route, User } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { addDays, formatDay, today } from "@/lib/dates";
import { searchFlights, type FlightResult } from "@/lib/flights/client";
import { sampleDates, sampleRoundTripPairs } from "@/lib/flights/sampler";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";

/** Dentro deste prazo, só um preço menor que o já avisado gera nova mensagem. */
export const ALERT_QUIET_DAYS = 3;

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

async function alreadyNotified(routeId: string, price: number, now: Date): Promise<boolean> {
  const previous = await prisma.alert.findFirst({
    where: {
      routeId,
      deliveryStatus: "SENT",
      sentAt: { gte: addDays(now, -ALERT_QUIET_DAYS) },
      priceFound: { lte: price },
    },
    select: { id: true },
  });
  return previous !== null;
}

function alertMessage(route: Route, flight: FlightResult): string {
  const price = flight.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return [
    "🛫 *Passagem encontrada!*",
    "",
    `📍 ${route.originCode} → ${route.destinationCode}`,
    `✈️ ${flight.airline}`,
    `📅 Ida: ${formatDay(flight.departureDate)}`,
    ...(flight.returnDate ? [`↩️ Volta: ${formatDay(flight.returnDate)}`] : []),
    `💰 *${price}*`,
    "",
    `🔗 ${flight.bookingLink}`,
  ].join("\n");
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

  if (best.price > Number(route.priceThreshold)) return;
  if (await alreadyNotified(route.id, best.price, now)) return;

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
