import { NextResponse } from "next/server";
import { VerifyOtpSchema } from "@/lib/validation/schemas";
import { prisma } from "@/lib/db/client";
import { verifyOtp } from "@/lib/auth/otp";
import { createSession, sessionCookieOptions } from "@/lib/auth/session";
import { apiError } from "@/lib/api/handler";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = VerifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues.map((e) => e.message).join("; "));
  }

  const { phone, code } = parsed.data;

  const user = await prisma.user.findUnique({ where: { phone } });
  // Mesma resposta em todos os casos, para não revelar quem tem conta.
  const valid = user && user.status !== "BLOCKED" && (await verifyOtp(user.id, code));
  if (!valid) return apiError("Código inválido ou expirado. Peça um novo código.", 401);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      status: "ACTIVE",
      consentAt: user.consentAt ?? new Date(),
    },
  });

  const token = await createSession({ userId: user.id, phone: user.phone });
  const cookieOpts = sessionCookieOptions();

  const response = NextResponse.json({
    user: {
      id: user.id,
      phone: user.phone,
      name: user.name,
      planTier: user.planTier,
    },
  });

  response.cookies.set(cookieOpts.name, token, cookieOpts);
  return response;
}
