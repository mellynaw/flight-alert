import { travelPeriodError } from "@/lib/validation/schemas";

const now = new Date("2026-07-05T15:00:00Z");
const oneWay = { tripType: "ONE_WAY" as const, outboundFrom: "2026-07-01", outboundTo: "2026-07-10" };
const roundTrip = { ...oneWay, tripType: "ROUND_TRIP" as const, returnFrom: "2026-07-12", returnTo: "2026-07-20" };

it("aceita períodos válidos, inclusive o que já começou ou termina hoje", () => {
  expect(travelPeriodError(oneWay, now)).toBeNull();
  expect(travelPeriodError({ ...oneWay, outboundTo: "2026-07-05" }, now)).toBeNull();
  expect(travelPeriodError(roundTrip, now)).toBeNull();
});

it.each([
  ["ida invertida", { ...oneWay, outboundFrom: "2026-07-11" }],
  ["ida no passado", { ...oneWay, outboundTo: "2026-07-04" }],
  ["volta ausente", { ...roundTrip, returnTo: null }],
  ["volta invertida", { ...roundTrip, returnFrom: "2026-07-21" }],
  ["volta antes da ida", { ...roundTrip, returnFrom: "2026-06-01", returnTo: "2026-06-30" }],
])("recusa %s", (_caso, period) => {
  expect(travelPeriodError(period, now)).toEqual(expect.any(String));
});
