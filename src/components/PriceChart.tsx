"use client";

import { useEffect, useRef, useState } from "react";
import { APP_TIMEZONE } from "@/lib/dates";

export interface PricePoint {
  at: string;
  price: number;
  alerted?: boolean;
}

const HEIGHT = 260;
const PAD = { top: 20, right: 16, bottom: 30, left: 64 };
const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: APP_TIMEZONE });
const momentLabel = (iso: string) =>
  `${dayLabel(iso)}, ${new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE })}`;

function ticksFor(min: number, max: number): number[] {
  const rough = (max - min) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  return ticks;
}

/** Menor preço de cada rodada, com o limite da pessoa e os momentos de aviso. */
export function PriceChart({ points, limit }: { points: PricePoint[]; limit: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  if (points.length === 0) {
    return <p>O gráfico aparece depois da primeira rodada de consultas.</p>;
  }

  const values = [...points.map((p) => p.price), limit];
  const spread = Math.max(Math.max(...values) - Math.min(...values), limit * 0.1);
  const min = Math.min(...values) - spread * 0.12;
  const max = Math.max(...values) + spread * 0.12;
  const start = Date.parse(points[0].at);
  const duration = Date.parse(points[points.length - 1].at) - start;
  const right = width - PAD.right;
  const x = (p: PricePoint) =>
    duration === 0 ? (PAD.left + right) / 2 : PAD.left + ((Date.parse(p.at) - start) / duration) * (right - PAD.left);
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);
  const current = active === null ? null : points[Math.min(active, points.length - 1)];

  function pickNearest(clientX: number, target: SVGSVGElement) {
    const px = clientX - target.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p) - px) < Math.abs(x(points[nearest]) - px)) nearest = i;
    });
    setActive(nearest);
  }

  function handleKey(e: React.KeyboardEvent) {
    const last = points.length - 1;
    const from = active ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  }

  return (
    <div>
      <p className="mb-2 min-h-[1.5em] text-sm font-medium" aria-live="polite">
        {current
          ? `${momentLabel(current.at)}: ${reais(current.price)}${current.alerted ? ", com aviso" : ""}`
          : "Passe o mouse ou toque no gráfico para ver cada rodada."}
      </p>
      <div ref={box}>
        <svg
          width={width}
          height={HEIGHT}
          className="block max-w-full touch-pan-y"
          role="img"
          tabIndex={0}
          aria-label={`Menor preço em ${points.length} rodadas. Último: ${reais(points[points.length - 1].price)}. Limite: ${reais(limit)}. Use as setas para percorrer.`}
          onPointerMove={(e) => pickNearest(e.clientX, e.currentTarget)}
          onPointerDown={(e) => pickNearest(e.clientX, e.currentTarget)}
          onPointerLeave={() => setActive(null)}
          onKeyDown={handleKey}
          onBlur={() => setActive(null)}
        >
          {ticksFor(min, max).map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={right} y1={y(t)} y2={y(t)} className="stroke-tinta/15" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-tinta text-[13px]">
                {reais(t)}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={HEIGHT - 8} className="fill-tinta text-[13px]">{dayLabel(points[0].at)}</text>
          {duration > 0 && (
            <text x={right} y={HEIGHT - 8} textAnchor="end" className="fill-tinta text-[13px]">
              {dayLabel(points[points.length - 1].at)}
            </text>
          )}
          <line x1={PAD.left} x2={right} y1={y(limit)} y2={y(limit)} strokeWidth={2} strokeDasharray="7 6" className="stroke-tinta" />
          {current && (
            <line x1={x(current)} x2={x(current)} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="stroke-tinta/50" />
          )}
          <polyline
            points={points.map((p) => `${x(p)},${y(p.price)}`).join(" ")}
            fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-azul"
          />
          {points.map((p, i) =>
            p.alerted || p === current || points.length === 1 ? (
              <circle key={i} cx={x(p)} cy={y(p.price)} r={p.alerted ? 7 : 5} strokeWidth={2}
                className={p.alerted ? "fill-rosa stroke-tinta" : "fill-azul stroke-folha"} />
            ) : null
          )}
        </svg>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li className="flex items-center gap-2"><span className="h-0.5 w-5 bg-azul" />menor preço da rodada</li>
        <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-tinta" />seu limite</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-tinta bg-rosa" />aviso enviado</li>
      </ul>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium underline underline-offset-4">Ver em tabela</summary>
        <div className="mt-2 max-h-60 overflow-auto" tabIndex={0} role="region" aria-label="Tabela de preços">
          <table className="w-full text-left tabular-nums">
            <thead><tr><th className="py-1 pr-4">Rodada</th><th className="pr-4">Preço</th><th>Aviso</th></tr></thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.at} className="border-t border-tinta/15">
                  <td className="py-1 pr-4">{momentLabel(p.at)}</td><td className="pr-4">{reais(p.price)}</td><td>{p.alerted ? "sim" : "não"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
