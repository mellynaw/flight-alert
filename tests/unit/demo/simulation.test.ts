import { DESTINATIONS, MAX_ROUNDS, simulate } from "@/lib/demo/simulation";

it.each(DESTINATIONS.map((d) => [d.city, d] as const))("%s mostra todos os casos em dez dias", (_city, d) => {
  const history = simulate(d, d.startLimit, MAX_ROUNDS);
  const decisions = new Set(history.map((r) => r.decision));
  expect(decisions).toEqual(new Set(["notify", "above-limit", "already-notified"]));
  // A primeira mensagem chega no primeiro dia ou dois, para a visita não ficar esperando
  expect(history.findIndex((r) => r.decision === "notify")).toBeLessThan(16);
  // Antes do primeiro aviso há pelo menos uma rodada sem mensagem
  expect(history[0].decision).toBe("above-limit");
});

it("consulta o período inteiro e no máximo 7 datas por rodada", () => {
  const history = simulate(DESTINATIONS[0], 800, 5);
  expect(new Set(history.flatMap((r) => r.quotes.map((q) => q.date))).size).toBe(30);
  history.forEach((r) => expect(r.quotes.length).toBeLessThanOrEqual(7));
});

it("sem limite que caiba, não há mensagem", () => {
  expect(simulate(DESTINATIONS[0], 1, MAX_ROUNDS).some((r) => r.decision === "notify")).toBe(false);
});
