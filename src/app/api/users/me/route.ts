import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { apiError } from "@/lib/api/handler";
import { UpdateUserSchema, DeleteUserSchema } from "@/lib/validation/schemas";
import { getRouteLimit } from "@/lib/plans/limits";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const activeRouteCount = await prisma.route.count({
    where: { userId: user.id, status: { in: ["ACTIVE", "PAUSED"] } },
  });

  return NextResponse.json({
    id: user.id,
    phone: user.phone,
    name: user.name,
    planTier: user.planTier,
    activeRouteCount,
    freeRouteLimit: getRouteLimit(user.planTier),
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) return apiError(parsed.error.issues[0].message);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: parsed.data,
  });

  const activeRouteCount = await prisma.route.count({
    where: { userId: user.id, status: { in: ["ACTIVE", "PAUSED"] } },
  });

  return NextResponse.json({
    id: updated.id,
    phone: updated.phone,
    name: updated.name,
    planTier: updated.planTier,
    activeRouteCount,
    freeRouteLimit: getRouteLimit(updated.planTier),
  });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("Não autorizado", 401);

  const body = await req.json().catch(() => ({}));
  const parsed = DeleteUserSchema.safeParse(body);
  if (!parsed.success) return apiError("Confirmação obrigatória para deletar a conta");

  await prisma.user.delete({ where: { id: user.id } });

  const response = NextResponse.json({ message: "Conta excluída" });
  response.cookies.set("auth_token", "", { maxAge: 0, path: "/" });
  return response;
}
