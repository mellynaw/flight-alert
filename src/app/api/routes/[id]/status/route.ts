import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { apiError } from "@/lib/api/handler";
import { UpdateRouteStatusSchema } from "@/lib/validation/schemas";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const { id } = await params;
  const route = await prisma.route.findFirst({ where: { id, userId: user.id } });
  if (!route) return apiError("Rota não encontrada", 404);
  if (route.status === "EXPIRED") return apiError("Não é possível alterar uma rota expirada", 409);

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateRouteStatusSchema.safeParse(body);
  if (!parsed.success) return apiError(parsed.error.issues[0].message);

  const updated = await prisma.route.update({
    where: { id },
    data: { status: parsed.data.status },
  });

  return NextResponse.json({ id: updated.id, status: updated.status });
}
