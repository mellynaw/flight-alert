import { prisma } from "@/lib/db/client";
import { searchFlights } from "@/lib/flights/client";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";
import { checkRoute } from "@/worker/price-check";

jest.mock("@/lib/flights/client", () => ({ searchFlights: jest.fn() }));
jest.mock("@/lib/whatsapp/client", () => ({ sendWhatsAppMessage: jest.fn() }));
jest.mock("@/lib/db/client", () => ({
  prisma: {
    route: { update: jest.fn() },
    priceCheck: { create: jest.fn().mockResolvedValue({ id: "pc" }) },
    alert: { aggregate: jest.fn(), create: jest.fn() },
  },
}));

const search = searchFlights as jest.Mock;
const send = sendWhatsAppMessage as jest.Mock;
const previousAlert = prisma.alert.aggregate as jest.Mock;
const now = new Date("2026-07-05T15:00:00Z");
const route = {
  id: "r", tripType: "ONE_WAY", originCode: "GRU", destinationCode: "REC",
  priceThreshold: 800, checkCount: 0,
  outboundFrom: new Date("2026-07-01"), outboundTo: new Date("2026-07-07"),
  returnFrom: null, returnTo: null, user: { phone: "+5511999990000" },
} as unknown as Parameters<typeof checkRoute>[0];

const priceOf = (price: number) =>
  search.mockImplementation(async ({ outboundDate }) => ({
    price, airline: "Exemplo", departureDate: outboundDate, bookingLink: "https://www.google.com/x",
  }));

beforeEach(() => {
  jest.clearAllMocks();
  send.mockResolvedValue(undefined);
  previousAlert.mockResolvedValue({ _min: { priceFound: null } });
  jest.spyOn(console, "error").mockImplementation(() => {});
});

it("não consulta dias que já passaram", async () => {
  priceOf(900);
  await checkRoute(route, now);
  expect(search.mock.calls.map(([q]) => q.outboundDate)).toEqual(["2026-07-05", "2026-07-06", "2026-07-07"]);
});

it("avisa quando o preço é igual ou menor que o limite, com a data certa", async () => {
  priceOf(800);
  await checkRoute(route, now);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][1]).toContain("Ida: 05/07/2026");
  expect(prisma.alert.create).toHaveBeenCalledWith({ data: expect.objectContaining({ deliveryStatus: "SENT" }) });
});

it("não avisa acima do limite, mas guarda o preço", async () => {
  priceOf(801);
  await checkRoute(route, now);
  expect(send).not.toHaveBeenCalled();
  expect(prisma.priceCheck.create).toHaveBeenCalledWith({ data: { routeId: "r", lowestPrice: 801 } });
});

it("não repete um preço já avisado nos últimos dias", async () => {
  priceOf(700);
  previousAlert.mockResolvedValue({ _min: { priceFound: 700 } });
  await checkRoute(route, now);
  expect(send).not.toHaveBeenCalled();
  expect(previousAlert.mock.calls[0][0].where).toEqual({
    routeId: "r", deliveryStatus: "SENT",
    sentAt: { gte: new Date("2026-07-02T15:00:00Z") },
  });
});

it("registra a falha de envio, para tentar de novo no próximo ciclo", async () => {
  priceOf(700);
  send.mockRejectedValue(new Error("fora do ar"));
  await checkRoute(route, now);
  expect(prisma.alert.create).toHaveBeenCalledWith({ data: expect.objectContaining({ deliveryStatus: "FAILED" }) });
});

it("avança as datas mesmo sem achar voo", async () => {
  search.mockResolvedValue(null);
  await checkRoute(route, now);
  expect(prisma.route.update).toHaveBeenCalledWith({ where: { id: "r" }, data: { checkCount: { increment: 1 } } });
  expect(prisma.priceCheck.create).not.toHaveBeenCalled();
});
