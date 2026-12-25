// Datas de viagem são só dia, guardadas como meia-noite em UTC. Formatar no fuso
// do Brasil mostraria o dia anterior, por isso elas são sempre lidas em UTC.
export const APP_TIMEZONE = "America/Sao_Paulo";
const DAY_MS = 86_400_000;

export function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/** Hoje no Brasil, como meia-noite em UTC. */
export function today(now: Date = new Date()): Date {
  return new Date(now.toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE }));
}

/** Aceita só YYYY-MM-DD que exista no calendário (2026-02-31 não passa). */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && toDateString(date) === value;
}

/** Para datas de viagem. */
export function formatDay(value: Date | string): string {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

/** Para momentos, como o envio de um alerta. */
export function formatMoment(value: Date | string): string {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE });
}
