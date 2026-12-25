import { formatDay } from "@/lib/dates";
import type { FlightResult } from "@/lib/flights/client";

/** Dentro deste prazo, só um preço menor que o já avisado gera nova mensagem. */
export const ALERT_QUIET_DAYS = 3;

export type AlertDecision = "notify" | "above-limit" | "already-notified";

/**
 * Regra única do alerta, usada pelo robô e pela demonstração.
 * `lowestRecent` é o menor preço avisado nos últimos ALERT_QUIET_DAYS dias.
 */
export function decideAlert(
  price: number,
  limit: number,
  lowestRecent: number | null
): AlertDecision {
  if (price > limit) return "above-limit";
  if (lowestRecent !== null && lowestRecent <= price) return "already-notified";
  return "notify";
}

export function alertMessage(
  route: { originCode: string; destinationCode: string },
  flight: FlightResult
): string {
  const price = flight.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return [
    "🛫 *Passagem encontrada!*",
    "",
    `📍 ${route.originCode} → ${route.destinationCode}`,
    `✈️ ${flight.airline}`,
    `📅 Ida: ${formatDay(flight.departureDate)}`,
    ...(flight.returnDate ? [`↩️ Volta: ${formatDay(flight.returnDate)}`] : []),
    `💰 *${price}*`,
    "",
    `🔗 ${flight.bookingLink}`,
  ].join("\n");
}
