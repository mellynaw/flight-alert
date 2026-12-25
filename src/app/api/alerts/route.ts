import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { apiError } from "@/lib/api/handler";
import { AlertsQuerySchema } from "@/lib/validation/schemas";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const { searchParams } = new URL(req.url);
  const parsed = AlertsQuerySchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) return apiError(parsed.error.issues[0].message);

  const { page, limit, routeId } = parsed.data;
  const skip = (page - 1) * limit;

  // Filtra sempre pelo dono da rota, inclusive quando routeId vem na URL.
  const where = { route: { userId: user.id }, ...(routeId && { routeId }) };

  const [alerts, total] = await Promise.all([
    prisma.alert.findMany({
      where,
      orderBy: { sentAt: "desc" },
      skip,
      take: limit,
      include: {
        route: { select: { originCode: true, destinationCode: true, tripType: true } },
      },
    }),
    prisma.alert.count({ where }),
  ]);

  return NextResponse.json({
    alerts: alerts.map((a) => ({
      id: a.id,
      routeId: a.routeId,
      route: a.route,
      priceFound: Number(a.priceFound),
      airline: a.airline,
      departureDate: a.departureDate.toISOString().slice(0, 10),
      returnDate: a.returnDate?.toISOString().slice(0, 10) ?? null,
      bookingLink: a.bookingLink,
      sentAt: a.sentAt.toISOString(),
      deliveryStatus: a.deliveryStatus,
    })),
    pagination: { page, limit, total },
  });
}
