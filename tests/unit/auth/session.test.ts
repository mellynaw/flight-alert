import { createSession, verifySession } from "@/lib/auth/session";

jest.mock("next/headers", () => ({ cookies: jest.fn() }));

const payload = { userId: "u", phone: "+5511999990000" };

it("não assina sessão sem um segredo forte", async () => {
  delete process.env.AUTH_SECRET;
  await expect(createSession(payload)).rejects.toThrow("AUTH_SECRET");
  process.env.AUTH_SECRET = "curto";
  await expect(createSession(payload)).rejects.toThrow("AUTH_SECRET");
});

it("recusa sessão assinada com outro segredo", async () => {
  process.env.AUTH_SECRET = "a".repeat(32);
  const token = await createSession(payload);
  expect(await verifySession(token)).toMatchObject(payload);
  process.env.AUTH_SECRET = "b".repeat(32);
  expect(await verifySession(token)).toBeNull();
});
