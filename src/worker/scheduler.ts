import cron from "node-cron";
import { APP_TIMEZONE } from "@/lib/dates";
import { runPriceChecks } from "./price-check";
import { expireRoutes } from "./route-expiry";

const PRICE_SCHEDULE = process.env.WORKER_CRON_SCHEDULE ?? "0 */3 * * *";
const EXPIRY_SCHEDULE = "0 1 * * *";

let running = false;

async function runAll(): Promise<void> {
  // Uma rodada longa não pode se sobrepor à próxima e gastar consultas em dobro.
  if (running) {
    console.warn("[scheduler] Rodada anterior ainda em andamento, pulando esta");
    return;
  }
  running = true;
  try {
    await expireRoutes();
    await runPriceChecks();
  } catch (err) {
    console.error("[scheduler] Rodada falhou:", err);
  } finally {
    running = false;
  }
}

cron.schedule(PRICE_SCHEDULE, runAll, { timezone: APP_TIMEZONE });
cron.schedule(
  EXPIRY_SCHEDULE,
  () => expireRoutes().catch((err) => console.error("[expiry] Falhou:", err)),
  { timezone: APP_TIMEZONE }
);

console.log(`[scheduler] Worker iniciado. Agenda: ${PRICE_SCHEDULE}`);
void runAll();
