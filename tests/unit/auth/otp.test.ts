import bcrypt from "bcryptjs";
import { MAX_OTP_ATTEMPTS, generateOtpCode, verifyOtp } from "@/lib/auth/otp";
import { prisma } from "@/lib/db/client";

jest.mock("@/lib/db/client", () => ({
  prisma: { otpCode: { findFirst: jest.fn(), updateMany: jest.fn() } },
}));
const otp = prisma.otpCode as unknown as { findFirst: jest.Mock; updateMany: jest.Mock };

// Um código guardado, com o mesmo comportamento condicional do banco.
let row: { id: string; codeHash: string; attempts: number; usedAt: Date | null };
beforeEach(() => {
  row = { id: "otp", codeHash: bcrypt.hashSync("123456", 4), attempts: 0, usedAt: null };
  otp.findFirst.mockImplementation(async () => (row.usedAt ? null : { ...row }));
  otp.updateMany.mockImplementation(async ({ where, data }) => {
    if (row.usedAt || (where.attempts && row.attempts >= where.attempts.lt)) return { count: 0 };
    if (data.attempts) row.attempts += 1;
    if (data.usedAt) row.usedAt = data.usedAt;
    return { count: 1 };
  });
});

it("gera códigos de 6 dígitos", () => {
  for (let i = 0; i < 50; i++) expect(generateOtpCode()).toMatch(/^[1-9]\d{5}$/);
});

it("aceita o código certo uma única vez", async () => {
  expect(await verifyOtp("u", "123456")).toBe(true);
  expect(await verifyOtp("u", "123456")).toBe(false);
});

it("recusa até o código certo depois do limite de tentativas", async () => {
  for (let i = 0; i < MAX_OTP_ATTEMPTS; i++) expect(await verifyOtp("u", "000000")).toBe(false);
  expect(await verifyOtp("u", "123456")).toBe(false);
});
