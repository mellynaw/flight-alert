import { GET } from "@/app/api/alerts/route";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/client";

jest.mock("@/lib/auth/current-user", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/db/client", () => ({
  prisma: { alert: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } },
}));

it("filtra pelo dono mesmo quando a URL traz a rota de outra pessoa", async () => {
  (getCurrentUser as jest.Mock).mockResolvedValue({ id: "eu" });
  const res = await GET(new Request("http://localhost/api/alerts?routeId=rota-de-outra-pessoa"));
  expect(res.status).toBe(200);
  const where = { route: { userId: "eu" }, routeId: "rota-de-outra-pessoa" };
  expect(prisma.alert.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
  expect(prisma.alert.count).toHaveBeenCalledWith({ where });
});

it("exige login", async () => {
  (getCurrentUser as jest.Mock).mockResolvedValue(null);
  expect((await GET(new Request("http://localhost/api/alerts"))).status).toBe(401);
});
