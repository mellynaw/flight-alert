import { NextResponse } from "next/server";
import { RequestOtpSchema } from "@/lib/validation/schemas";
import { prisma } from "@/lib/db/client";
import { createOtp } from "@/lib/auth/otp";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";
import { apiError } from "@/lib/api/handler";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 3;

function getAllowedPhones(): Set<string> | null {
  const raw = process.env.ALLOWED_PHONES ?? "";
  if (!raw.trim()) return null;
  return new Set(raw.split(",").map((p) => p.trim()).filter(Boolean));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = RequestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues.map((e) => e.message).join("; "));
  }

  const { phone } = parsed.data;

  const allowedPhones = getAllowedPhones();
  if (!allowedPhones || !allowedPhones.has(phone)) {
    return apiError(
      "O acesso está em fase beta fechada. Entre em contato para solicitar acesso.",
      403
    );
  }

  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const recentCount = await prisma.otpCode.count({
    where: {
      user: { phone },
      createdAt: { gte: windowStart },
    },
  });

  if (recentCount >= RATE_LIMIT_MAX) {
    return apiError("Muitas tentativas. Aguarde 15 minutos.", 429);
  }

  let user = await prisma.user.findUnique({ where: { phone } });

  if (!user) {
    user = await prisma.user.create({
      data: { phone, status: "PENDING_VERIFICATION" },
    });
  }

  if (user.status === "BLOCKED") return apiError("Conta bloqueada", 403);

  const code = await createOtp(user.id);

  const message =
    `🛫 *Flight Alert* — código de verificação\n\n` +
    `Seu código é: *${code}*\n\n` +
    `Válido por 5 minutos. Não compartilhe com ninguém.`;

  try {
    await sendWhatsAppMessage(phone, message);
  } catch (err) {
    console.error("[request-otp] WhatsApp send failed:", err);
    return apiError("Não foi possível enviar o código. Tente novamente.", 503);
  }

  return NextResponse.json({ message: "Código enviado" });
}
