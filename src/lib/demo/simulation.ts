// Preços inventados, regras reais: a escolha das datas e a decisão de avisar são
// as mesmas funções que o robô usa.
import { ALERT_QUIET_DAYS, decideAlert, type AlertDecision } from "@/lib/alerts";
import { addDays, daysBetween } from "@/lib/dates";
import { sampleDates } from "@/lib/flights/sampler";

export const HOURS_PER_ROUND = 3;
export const ROUNDS_PER_DAY = 24 / HOURS_PER_ROUND;
export const MAX_ROUNDS = ROUNDS_PER_DAY * 10;
export const PERIOD_FROM = new Date("2027-03-01");
export const PERIOD_TO = new Date("2027-03-30");
const START = new Date("2027-02-01T09:00:00Z");

interface Sale {
  days: [number, number]; // dias do período com desconto
  rounds: [number, number]; // rodadas em que o desconto está no ar
  factor: number;
}

export interface Destination {
  code: string;
  city: string;
  base: number;
  startLimit: number;
  step: number;
  sales: Sale[];
}

export const DESTINATIONS: Destination[] = [
  { code: "REC", city: "Recife", base: 980, startLimit: 800, step: 10,
    sales: [{ days: [8, 13], rounds: [5, 22], factor: 0.76 }, { days: [18, 22], rounds: [40, 62], factor: 0.62 }] },
  { code: "LIS", city: "Lisboa", base: 4200, startLimit: 3300, step: 50,
    sales: [{ days: [2, 6], rounds: [6, 26], factor: 0.74 }, { days: [15, 24], rounds: [34, 50], factor: 0.66 }] },
  { code: "EZE", city: "Buenos Aires", base: 1750, startLimit: 1350, step: 10,
    sales: [{ days: [20, 27], rounds: [4, 18], factor: 0.75 }, { days: [4, 11], rounds: [44, 70], factor: 0.64 }] },
  { code: "SCL", city: "Santiago", base: 1620, startLimit: 1250, step: 10,
    sales: [{ days: [10, 16], rounds: [3, 20], factor: 0.76 }, { days: [23, 28], rounds: [30, 48], factor: 0.65 }] },
];

export function fakePrice(destination: Destination, date: string, round: number): number {
  const day = daysBetween(PERIOD_FROM, new Date(date));
  const weekday = new Date(date).getUTCDay();
  const seed = destination.base % 97;
  const factor =
    1 +
    0.07 * Math.sin(day * 1.7 + seed) +
    0.05 * Math.sin(round / 9 + day * 0.4 + seed) +
    (weekday === 5 || weekday === 6 ? 0.14 : 0);
  const sale = destination.sales.find(
    (s) => day >= s.days[0] && day <= s.days[1] && round >= s.rounds[0] && round <= s.rounds[1]
  );
  return Math.round(destination.base * factor * (sale?.factor ?? 1));
}

export interface Round {
  number: number;
  at: Date;
  quotes: Array<{ date: string; price: number }>;
  best: { date: string; price: number };
  decision: AlertDecision;
}

export function simulate(destination: Destination, limit: number, rounds: number): Round[] {
  const history: Round[] = [];
  for (let cycle = 0; cycle < rounds; cycle++) {
    const at = new Date(START.getTime() + cycle * HOURS_PER_ROUND * 3_600_000);
    const quotes = sampleDates(PERIOD_FROM, PERIOD_TO, undefined, cycle).map((date) => ({
      date,
      price: fakePrice(destination, date, cycle),
    }));
    const best = quotes.reduce((a, b) => (b.price < a.price ? b : a));
    const recent = history
      .filter((r) => r.decision === "notify" && r.at >= addDays(at, -ALERT_QUIET_DAYS))
      .map((r) => r.best.price);
    history.push({
      number: cycle + 1,
      at,
      quotes,
      best,
      decision: decideAlert(best.price, limit, recent.length ? Math.min(...recent) : null),
    });
  }
  return history;
}
