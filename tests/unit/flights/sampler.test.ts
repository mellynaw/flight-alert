import { sampleDates, sampleRoundTripPairs } from "@/lib/flights/sampler";

const d = (s: string) => new Date(s);

describe("sampleDates", () => {
  it("devolve a única data de um período de um dia", () => {
    expect(sampleDates(d("2026-07-01"), d("2026-07-01"))).toEqual(["2026-07-01"]);
  });

  it("devolve todas as datas quando cabem no limite", () => {
    expect(sampleDates(d("2026-07-01"), d("2026-07-05"))).toEqual([
      "2026-07-01", "2026-07-02", "2026-07-03", "2026-07-04", "2026-07-05",
    ]);
  });

  it("devolve vazio se o período está invertido", () => {
    expect(sampleDates(d("2026-07-10"), d("2026-07-01"))).toEqual([]);
  });

  it.each([8, 14, 30, 31, 90])("cobre os %i dias do período sem passar de 7 por ciclo", (days) => {
    const to = new Date(d("2026-07-01").getTime() + (days - 1) * 86_400_000);
    const seen = new Set<string>();
    for (let cycle = 0; cycle < Math.ceil(days / 7); cycle++) {
      const dates = sampleDates(d("2026-07-01"), to, 7, cycle);
      expect(dates.length).toBeGreaterThan(0);
      expect(dates.length).toBeLessThanOrEqual(7);
      dates.forEach((date) => seen.add(date));
    }
    expect(seen.size).toBe(days);
  });
});

describe("sampleRoundTripPairs", () => {
  it("nunca põe a volta antes da ida nem passa de 9 pares", () => {
    const pairs = sampleRoundTripPairs(d("2026-07-01"), d("2026-07-30"), d("2026-07-10"), d("2026-08-10"));
    expect(pairs.length).toBeLessThanOrEqual(9);
    pairs.forEach((p) => expect(p.returnDate >= p.outboundDate).toBe(true));
  });

  it("consulta todas as combinações ao longo dos ciclos", () => {
    const seen = new Set<string>();
    for (let cycle = 0; cycle < 9; cycle++) {
      sampleRoundTripPairs(d("2026-07-01"), d("2026-07-09"), d("2026-07-10"), d("2026-07-18"), 3, cycle)
        .forEach((p) => seen.add(`${p.outboundDate}/${p.returnDate}`));
    }
    expect(seen.size).toBe(81);
  });
});
