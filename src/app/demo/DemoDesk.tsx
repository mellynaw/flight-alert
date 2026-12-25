"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PaperPlane } from "@/components/PaperPlane";
import { PriceChart } from "@/components/PriceChart";
import { ALERT_QUIET_DAYS, alertMessage } from "@/lib/alerts";
import { APP_TIMEZONE, addDays, daysBetween, toDateString } from "@/lib/dates";
import { DEMO_ONLY, SOURCE_URL } from "@/lib/demo/mode";
import {
  DESTINATIONS, MAX_ROUNDS, PERIOD_FROM, PERIOD_TO, ROUNDS_PER_DAY, simulate, type Round,
} from "@/lib/demo/simulation";

const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const clock = (at: Date) =>
  at.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE });
const dayMonth = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`;
const PERIOD = Array.from({ length: daysBetween(PERIOD_FROM, PERIOD_TO) + 1 }, (_, i) =>
  toDateString(addDays(PERIOD_FROM, i))
);

function explain(round: Round): string {
  const found = `O menor preço foi ${reais(round.best.price)}, para voar em ${dayMonth(round.best.date)}.`;
  if (round.decision === "notify") return `${found} Coube no seu limite e a mensagem foi enviada.`;
  if (round.decision === "above-limit") return `${found} Está acima do seu limite, então nada de mensagem.`;
  return `${found} Cabe no limite, mas um preço igual ou melhor já foi avisado há menos de ${ALERT_QUIET_DAYS} dias.`;
}

function Message({ round, destinationCode }: { round: Round; destinationCode: string }) {
  const text = alertMessage(
    { originCode: "GRU", destinationCode },
    { price: round.best.price, airline: "Companhia de exemplo", departureDate: round.best.date, bookingLink: "link da passagem" }
  );
  return (
    <li className="bg-folha p-4">
      <p className="mb-2 text-sm">{clock(round.at)}</p>
      <p className="whitespace-pre-line leading-snug">
        {text.split("*").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
      </p>
    </li>
  );
}

export function DemoDesk() {
  const [destination, setDestination] = useState(DESTINATIONS[0]);
  const [limit, setLimit] = useState(DESTINATIONS[0].startLimit);
  const [rounds, setRounds] = useState(3);
  const history = useMemo(() => simulate(destination, limit, rounds), [destination, limit, rounds]);
  const last = history[history.length - 1];
  const sent = history.filter((r) => r.decision === "notify").reverse();
  const lastSeen = new Map(history.flatMap((r) => r.quotes.map((q) => [q.date, q.price] as const)));
  const consulted = new Set(last.quotes.map((q) => q.date));
  const finished = rounds >= MAX_ROUNDS;

  // O avião pousa no dia mais barato da rodada
  const calendar = useRef<HTMLOListElement>(null);
  const [plane, setPlane] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const list = calendar.current;
    if (!list) return;
    const land = () => {
      const cell = list.querySelector<HTMLElement>(`[data-date="${last.best.date}"]`);
      if (cell) setPlane({ x: cell.offsetLeft + cell.offsetWidth - 26, y: cell.offsetTop - 14 });
    };
    land();
    const observer = new ResizeObserver(land);
    observer.observe(list);
    return () => observer.disconnect();
  }, [last.best.date]);

  const advance = (by: number) => setRounds((r) => Math.min(MAX_ROUNDS, r + by));

  return (
    <div className="mx-auto max-w-6xl px-5 pb-20 lg:px-10">
      <nav className="flex flex-wrap items-center justify-between gap-x-6 py-5 font-bold">
        <span>Flight Alert</span>
        {DEMO_ONLY ? (
          <a href={SOURCE_URL} className="py-2 underline underline-offset-4">Ver o código</a>
        ) : (
          <Link href="/login" className="py-2 underline underline-offset-4">Entrar</Link>
        )}
      </nav>

      <main>
        <header className="flex items-end justify-between gap-6 pb-10 pt-4">
          <div>
            <h1 className="max-w-[15ch] text-balance text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              Quanto você paga para ir a {destination.city}?
            </h1>
            <p className="mt-5 max-w-[52ch] text-xl leading-snug">
              Diga seu limite e deixe o tempo passar. Isto é uma demonstração: os preços são
              inventados, mas as regras são as do robô de verdade.
            </p>
          </div>
          <PaperPlane className="hidden w-52 shrink-0 -rotate-6 md:block" />
        </header>

        <div className="grid items-start gap-8 lg:grid-cols-12">
          <section aria-label="Sua rota" className="paper bg-folha lg:col-span-7 lg:-rotate-1">
            <fieldset>
              <legend className="mb-3 text-xl font-bold">De São Paulo para</legend>
              <div className="flex flex-wrap gap-2">
                {DESTINATIONS.map((d) => (
                  <button key={d.code} type="button" aria-pressed={d === destination}
                    onClick={() => { setDestination(d); setLimit(d.startLimit); }}
                    className={`min-h-11 border-2 border-tinta px-4 py-2 font-bold ${d === destination ? "bg-tinta text-folha" : "hover:bg-mesa"}`}>
                    {d.city}
                  </button>
                ))}
              </div>
            </fieldset>

            <label htmlFor="limit" className="mt-8 block text-xl font-bold">Só me avise se custar até</label>
            <output htmlFor="limit" className="block text-6xl font-extrabold tabular-nums tracking-tight sm:text-7xl">
              {reais(limit)}
            </output>
            <input id="limit" type="range" className="mt-3 h-11 w-full cursor-pointer accent-azul"
              min={Math.round((destination.base * 0.5) / 50) * 50} max={Math.round((destination.base * 1.2) / 50) * 50}
              step={destination.step} value={limit} aria-valuetext={reais(limit)}
              onChange={(e) => setLimit(Number(e.target.value))} />

            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className="action" disabled={finished} onClick={() => advance(1)}>Passar 3 horas</button>
              <button type="button" className="action" disabled={finished} onClick={() => advance(ROUNDS_PER_DAY)}>Passar um dia</button>
              <button type="button" className="min-h-11 px-2 font-bold underline underline-offset-4" onClick={() => setRounds(1)}>Recomeçar</button>
            </div>
            <p role="status" className="mt-5 min-h-[6em] max-w-[52ch] sm:min-h-[4.5em]">
              <strong>{clock(last.at)}.</strong> {explain(last)}
              {finished && " A demonstração termina aqui, depois de dez dias."}
            </p>
          </section>

          <section aria-labelledby="messages" className="paper flex flex-col self-stretch bg-rosa lg:col-span-5 lg:rotate-1">
            <h2 id="messages" className="text-2xl font-bold">
              {sent.length === 0 ? "Nenhuma mensagem ainda" : sent.length === 1 ? "1 mensagem no WhatsApp" : `${sent.length} mensagens no WhatsApp`}
            </h2>
            {sent.length === 0 ? (
              <p className="mt-4 grid min-h-28 flex-1 place-items-center border-2 border-dashed border-tinta/50 p-6 text-center">
                <span className="max-w-[26ch]">Nenhum preço coube no limite até agora. Passe mais tempo ou aumente o valor.</span>
              </p>
            ) : (
              <ul className="mt-4 max-h-[27rem] space-y-3 overflow-y-auto" tabIndex={0} aria-label="Mensagens enviadas">
                {sent.map((r) => <Message key={r.number} round={r} destinationCode={destination.code} />)}
              </ul>
            )}
          </section>

          <section aria-labelledby="calendar" className="paper grid-paper lg:col-span-7">
            <h2 id="calendar" className="text-2xl font-bold">As datas que ele pesquisa</h2>
            <p className="mt-2 max-w-[56ch]">
              Cada data é uma consulta paga, então ele olha poucas por vez e troca a cada rodada. Em azul, as desta rodada.
            </p>
            <ol ref={calendar} className="relative mt-6 grid grid-cols-5 gap-1.5 sm:grid-cols-6">
              {PERIOD.map((date) => (
                <li key={date} data-date={date}
                  className={`border-2 px-1.5 py-1.5 leading-tight sm:px-2 ${consulted.has(date) ? "border-azul bg-azul text-folha" : "border-tinta/40 bg-folha"}`}>
                  <span className="block text-sm">{dayMonth(date)}</span>
                  <span className="block text-sm font-bold tabular-nums sm:text-base">
                    {lastSeen.has(date) ? lastSeen.get(date)!.toLocaleString("pt-BR") : <span aria-label="ainda não consultada">?</span>}
                  </span>
                </li>
              ))}
              {plane && (
                <li aria-hidden="true" className="pointer-events-none absolute left-0 top-0 w-11 transition-transform duration-700 ease-out motion-reduce:transition-none"
                  style={{ transform: `translate(${plane.x}px, ${plane.y}px)` }}>
                  <PaperPlane className="w-full drop-shadow-md" />
                </li>
              )}
            </ol>
            <p className="mt-4 text-sm">O avião pousa no dia mais barato da rodada. Valores em reais.</p>
          </section>

          <section aria-labelledby="history" className="paper bg-folha lg:col-span-5">
            <h2 id="history" className="mb-3 text-2xl font-bold">O menor preço, rodada a rodada</h2>
            <PriceChart limit={limit}
              points={history.map((r) => ({ at: r.at.toISOString(), price: r.best.price, alerted: r.decision === "notify" }))} />
            <p className="mt-3 text-sm">Preços simulados.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
