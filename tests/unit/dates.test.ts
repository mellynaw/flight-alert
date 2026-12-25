import { formatDay, isCalendarDate, today } from "@/lib/dates";

it("mostra a data de viagem sem voltar um dia", () => {
  expect(formatDay("2026-07-10")).toBe("10/07/2026");
  expect(formatDay(new Date("2026-07-10T00:00:00Z"))).toBe("10/07/2026");
});

it("usa o dia do Brasil, não o de Londres", () => {
  expect(today(new Date("2026-07-10T01:00:00Z")).toISOString()).toBe("2026-07-09T00:00:00.000Z");
});

it("recusa datas que não existem", () => {
  expect(isCalendarDate("2026-02-28")).toBe(true);
  expect(isCalendarDate("2026-02-31")).toBe(false);
  expect(isCalendarDate("10/07/2026")).toBe(false);
});
