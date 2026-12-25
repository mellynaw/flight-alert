import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { apiError } from "@/lib/api/handler";
import { toDateString } from "@/lib/dates";
import { UpdateRouteSchema, travelPeriodError } from "@/lib/validation/schemas";

async function requireRoute(userId: string, routeId: string) {
  return prisma.route.findFirst({ where: { id: routeId, userId } });
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const { id } = await params;
  const route = await requireRoute(user.id, id);
  if (!route) return apiError("Rota não encontrada", 404);

  const [recentAlerts, priceChecks] = await Promise.all([
    prisma.alert.findMany({
      where: { routeId: id },
      orderBy: { sentAt: "desc" },
      take: 5,
    }),
    prisma.priceCheck.findMany({
      where: { routeId: id },
      orderBy: { checkedAt: "desc" },
      take: 80, // dez dias, no ritmo padrão de 3 em 3 horas
      include: { alerts: { where: { deliveryStatus: "SENT" }, select: { id: true } } },
    }),
  ]);

  return NextResponse.json({
    route: {
      id: route.id,
      tripType: route.tripType,
      originCode: route.originCode,
      destinationCode: route.destinationCode,
      priceThreshold: Number(route.priceThreshold),
      outboundFrom: route.outboundFrom.toISOString().slice(0, 10),
      outboundTo: route.outboundTo.toISOString().slice(0, 10),
      returnFrom: route.returnFrom?.toISOString().slice(0, 10) ?? null,
      returnTo: route.returnTo?.toISOString().slice(0, 10) ?? null,
      status: route.status,
      createdAt: route.createdAt.toISOString(),
    },
    priceHistory: priceChecks.reverse().map((c) => ({
      at: c.checkedAt.toISOString(),
      price: Number(c.lowestPrice),
      alerted: c.alerts.length > 0,
    })),
    recentAlerts: recentAlerts.map((a) => ({
      id: a.id,
      priceFound: Number(a.priceFound),
      airline: a.airline,
      departureDate: a.departureDate.toISOString().slice(0, 10),
      returnDate: a.returnDate?.toISOString().slice(0, 10) ?? null,
      bookingLink: a.bookingLink,
      sentAt: a.sentAt.toISOString(),
      deliveryStatus: a.deliveryStatus,
    })),
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const { id } = await params;
  const route = await requireRoute(user.id, id);
  if (!route) return apiError("Rota não encontrada", 404);
  if (route.status === "EXPIRED") return apiError("Não é possível editar uma rota expirada", 409);

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateRouteSchema.safeParse(body);
  if (!parsed.success) return apiError(parsed.error.issues.map((e) => e.message).join("; "));

  const d = parsed.data;
  if (d.outboundFrom || d.outboundTo || d.returnFrom || d.returnTo) {
    // Valida o período como vai ficar, juntando o que mudou com o que já existia.
    const periodError = travelPeriodError({
      tripType: route.tripType,
      outboundFrom: d.outboundFrom ?? toDateString(route.outboundFrom),
      outboundTo: d.outboundTo ?? toDateString(route.outboundTo),
      returnFrom: d.returnFrom ?? (route.returnFrom && toDateString(route.returnFrom)),
      returnTo: d.returnTo ?? (route.returnTo && toDateString(route.returnTo)),
    });
    if (periodError) return apiError(periodError);
  }

  const updated = await prisma.route.update({
    where: { id },
    data: {
      ...(d.priceThreshold !== undefined && { priceThreshold: d.priceThreshold }),
      ...(d.outboundFrom && { outboundFrom: new Date(d.outboundFrom) }),
      ...(d.outboundTo && { outboundTo: new Date(d.outboundTo) }),
      ...(d.returnFrom && { returnFrom: new Date(d.returnFrom) }),
      ...(d.returnTo && { returnTo: new Date(d.returnTo) }),
    },
  });

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    priceThreshold: Number(updated.priceThreshold),
    outboundFrom: updated.outboundFrom.toISOString().slice(0, 10),
    outboundTo: updated.outboundTo.toISOString().slice(0, 10),
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const { id } = await params;
  const route = await requireRoute(user.id, id);
  if (!route) return apiError("Rota não encontrada", 404);

  await prisma.route.delete({ where: { id } });
  return NextResponse.json({ message: "Rota excluída" });
}
