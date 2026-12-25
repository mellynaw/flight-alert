import type { ChildProcess } from "child_process";
import { TEST_DATABASE_URL, startDatabase } from "./database";

// Os módulos do app só são carregados depois que o banco existe.
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.AUTH_SECRET = "segredo-usado-somente-nos-testes-000";
process.env.ALLOWED_PHONES = "+5511999990001,+5511999990002";
process.env.SERPAPI_KEY = "chave-de-teste";
process.env.FREE_TIER_ROUTE_LIMIT = "2";

let token: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (token ? { value: token } : undefined) }),
}));

const ANA = "+5511999990001";
const BIA = "+5511999990002";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const json = (body: unknown, method = "POST") =>
  new Request("http://localhost/api", { method, body: JSON.stringify(body) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

let db: ChildProcess;
let messages: string[] = [];
let price = 500;

beforeAll(async () => {
  db = await startDatabase();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.startsWith("https://serpapi.com/")) {
      return Response.json({ other_flights: [{ price, flights: [{ airline: "Exemplo Air" }] }] });
    }
    if (url.includes("/message/sendText/")) {
      messages.push(JSON.parse(String(init?.body)).textMessage.text);
      return Response.json({});
    }
    throw new Error("Chamada de rede inesperada no teste");
  });
}, 40_000);

afterAll(async () => {
  const { prisma } = await import("@/lib/db/client");
  await prisma.$disconnect();
  db?.kill();
});

async function login(phone: string): Promise<string> {
  const request = await import("@/app/api/auth/request-otp/route");
  const verify = await import("@/app/api/auth/verify-otp/route");
  messages = [];
  expect((await request.POST(json({ phone, consent: true }))).status).toBe(200);
  const code = messages[0].match(/\*(\d{6})\*/)![1];
  const res = await verify.POST(json({ phone, code }));
  expect(res.status).toBe(200);
  return res.headers.get("set-cookie")!.match(/auth_token=([^;]+)/)![1];
}

it("login, rota, alerta e isolamento entre contas", async () => {
  const routes = await import("@/app/api/routes/route");
  const routeById = await import("@/app/api/routes/[id]/route");
  const alerts = await import("@/app/api/alerts/route");
  const me = await import("@/app/api/users/me/route");
  const { runPriceChecks } = await import("@/worker/price-check");
  const { prisma } = await import("@/lib/db/client");

  // Sem login, e fora da lista de convidados
  expect((await routes.GET()).status).toBe(401);
  const request = await import("@/app/api/auth/request-otp/route");
  expect((await request.POST(json({ phone: "+5511999990003", consent: true }))).status).toBe(403);

  const ana = await login(ANA);
  const bia = await login(BIA);

  // Período inválido é recusado; o válido cria a rota
  token = ana;
  const trip = {
    tripType: "ONE_WAY", originCode: "GRU", destinationCode: "REC",
    priceThreshold: 800, outboundFrom: day(10), outboundTo: day(40),
  };
  const inverted = await routes.POST(json({ ...trip, outboundFrom: day(41) }));
  expect(inverted.status).toBe(400);
  expect((await inverted.json()).error).toContain("data final");
  const created = await routes.POST(json(trip));
  expect(created.status).toBe(201);
  const { id } = await created.json();
  expect((await routeById.PATCH(json({ outboundTo: day(5) }, "PATCH"), params(id))).status).toBe(400);

  // Primeiro preço baixo avisa; igual não repete; menor avisa de novo
  messages = [];
  await runPriceChecks();
  expect(messages).toHaveLength(1);
  expect(messages[0]).toContain("GRU → REC");
  expect(messages[0]).not.toContain("chave-de-teste");
  await runPriceChecks();
  expect(messages).toHaveLength(1);
  price = 450;
  await runPriceChecks();
  expect(messages).toHaveLength(2);
  expect(await prisma.priceCheck.count({ where: { routeId: id } })).toBe(3);
  expect((await prisma.route.findUnique({ where: { id } }))?.checkCount).toBe(3);

  // O histórico mostra os três preços e quais viraram aviso
  const detail = await (await routeById.GET(new Request("http://localhost"), params(id))).json();
  expect(detail.priceHistory.map((p: { price: number }) => p.price)).toEqual([500, 500, 450]);
  expect(detail.priceHistory.map((p: { alerted: boolean }) => p.alerted)).toEqual([true, false, true]);

  // Ana vê os alertas dela; Bia não vê nem altera, mesmo sabendo o código da rota
  const byRoute = () => new Request(`http://localhost/api/alerts?routeId=${id}`);
  expect((await (await alerts.GET(byRoute())).json()).pagination.total).toBe(2);
  token = bia;
  expect((await (await alerts.GET(byRoute())).json()).pagination.total).toBe(0);
  expect((await routeById.GET(byRoute(), params(id))).status).toBe(404);
  expect((await routeById.DELETE(byRoute(), params(id))).status).toBe(404);

  // Conta bloqueada perde o acesso na hora, mesmo com sessão válida
  await prisma.user.update({ where: { phone: BIA }, data: { status: "BLOCKED" } });
  expect((await me.GET()).status).toBe(401);

  // Excluir a conta apaga rotas, preços e alertas
  token = ana;
  expect((await me.DELETE(json({ confirm: true }, "DELETE"))).status).toBe(200);
  expect(await prisma.route.count()).toBe(0);
  expect(await prisma.priceCheck.count()).toBe(0);
  expect(await prisma.alert.count()).toBe(0);
}, 30_000);
