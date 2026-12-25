import { randomInt } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/client";

const OTP_TTL_MINUTES = 5;
export const MAX_OTP_ATTEMPTS = 5;

export function generateOtpCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

/** Cria um código novo e invalida os anteriores. */
export async function createOtp(userId: string): Promise<string> {
  const now = new Date();
  await prisma.otpCode.updateMany({
    where: { userId, usedAt: null, expiresAt: { gt: now } },
    data: { expiresAt: now },
  });

  const code = generateOtpCode();
  await prisma.otpCode.create({
    data: {
      userId,
      codeHash: await bcrypt.hash(code, 10),
      expiresAt: new Date(now.getTime() + OTP_TTL_MINUTES * 60_000),
    },
  });
  return code;
}

export async function verifyOtp(userId: string, code: string): Promise<boolean> {
  const record = await prisma.otpCode.findFirst({
    where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!record) return false;

  // Conta a tentativa antes de comparar, numa operação só, para que pedidos
  // simultâneos não passem do limite.
  const attempt = await prisma.otpCode.updateMany({
    where: { id: record.id, usedAt: null, attempts: { lt: MAX_OTP_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (attempt.count === 0) return false;

  if (!(await bcrypt.compare(code, record.codeHash))) return false;

  const used = await prisma.otpCode.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return used.count === 1;
}
