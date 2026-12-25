import { searchFlights } from "@/lib/flights/client";

const search = { originCode: "GRU", destinationCode: "REC", outboundDate: "2026-07-10" };
const reply = (body: unknown, status = 200) =>
  jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  process.env.SERPAPI_KEY = "chave-de-teste";
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("acha o menor preço mesmo fora dos melhores voos", async () => {
  reply({
    best_flights: [{ price: 900, flights: [{ airline: "A" }] }],
    other_flights: [{ flights: [] }, { price: 640, flights: [{ airline: "B" }] }],
  });
  expect(await searchFlights(search)).toMatchObject({ price: 640, airline: "B" });
});

it.each([undefined, "https://serpapi.com/search?api_key=chave-de-teste"])(
  "nunca põe a chave no link enviado ao usuário",
  async (url) => {
    reply({ best_flights: [{ price: 900 }], search_metadata: { google_flights_url: url } });
    const result = await searchFlights(search);
    expect(result?.bookingLink).toMatch(/^https:\/\/www\.google\.com\/travel\/flights\?/);
    expect(result?.bookingLink).not.toContain("chave-de-teste");
  }
);

it("não registra a chave quando a rede falha", async () => {
  jest.spyOn(global, "fetch").mockRejectedValue(new Error("falhou: api_key=chave-de-teste"));
  expect(await searchFlights(search)).toBeNull();
  expect(JSON.stringify((console.error as jest.Mock).mock.calls)).not.toContain("chave-de-teste");
});

it("devolve null sem voos ou com erro da API", async () => {
  reply({});
  expect(await searchFlights(search)).toBeNull();
  reply({}, 429);
  expect(await searchFlights(search)).toBeNull();
});
