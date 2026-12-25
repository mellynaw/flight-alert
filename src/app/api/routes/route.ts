import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { apiError } from "@/lib/api/handler";
import { CreateRouteSchema } from "@/lib/validation/schemas";
import { hasReachedRouteLimit, getRouteLimit } from "@/lib/plans/limits";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const routes = await prisma.route.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      alerts: {
        orderBy: { sentAt: "desc" },
        take: 1,
        select: { priceFound: true, sentAt: true },
      },
    },
  });

  return NextResponse.json({
    routes: routes.map((r) => ({
      id: r.id,
      tripType: r.tripType,
      originCode: r.originCode,
      destinationCode: r.destinationCode,
      priceThreshold: Number(r.priceThreshold),
      outboundFrom: r.outboundFrom.toISOString().slice(0, 10),
      outboundTo: r.outboundTo.toISOString().slice(0, 10),
      returnFrom: r.returnFrom?.toISOString().slice(0, 10) ?? null,
      returnTo: r.returnTo?.toISOString().slice(0, 10) ?? null,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      lastAlertPrice: r.alerts[0] ? Number(r.alerts[0].priceFound) : null,
      lastAlertAt: r.alerts[0]?.sentAt.toISOString() ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const limitReached = await hasReachedRouteLimit(user.id, user.planTier, prisma);
  if (limitReached) {
    return NextResponse.json(
      {
        error: "Limite de rotas atingido",
        limitReached: true,
        limit: getRouteLimit(user.planTier),
      },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = CreateRouteSchema.safeParse(body);
  if (!parsed.success) return apiError(parsed.error.issues.map((e) => e.message).join("; "));

  const d = parsed.data;
  const route = await prisma.route.create({
    data: {
      userId: user.id,
      tripType: d.tripType,
      originCode: d.originCode.toUpperCase(),
      destinationCode: d.destinationCode.toUpperCase(),
      priceThreshold: d.priceThreshold,
      outboundFrom: new Date(d.outboundFrom),
      outboundTo: new Date(d.outboundTo),
      returnFrom: d.returnFrom ? new Date(d.returnFrom) : null,
      returnTo: d.returnTo ? new Date(d.returnTo) : null,
    },
  });

  return NextResponse.json(
    {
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
    { status: 201 }
  );
}
