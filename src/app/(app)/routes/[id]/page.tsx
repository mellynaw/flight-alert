"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { PriceChart, type PricePoint } from "@/components/PriceChart";
import { formatDay } from "@/lib/dates";

interface Route {
  id: string; tripType: string; originCode: string; destinationCode: string;
  priceThreshold: number; outboundFrom: string; outboundTo: string;
  returnFrom: string | null; returnTo: string | null; status: string; createdAt: string;
}
interface Alert {
  id: string; priceFound: number; airline: string; departureDate: string;
  returnDate: string | null; bookingLink: string; sentAt: string; deliveryStatus: string;
}

export default function RouteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [route, setRoute] = useState<Route | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [priceHistory, setPriceHistory] = useState<PricePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingDates, setSavingDates] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");
  const [threshold, setThreshold] = useState("");
  const [outboundFrom, setOutboundFrom] = useState("");
  const [outboundTo, setOutboundTo] = useState("");
  const [returnFrom, setReturnFrom] = useState("");
  const [returnTo, setReturnTo] = useState("");

  useEffect(() => {
    fetch(`/api/routes/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setRoute(d.route);
        setAlerts(d.recentAlerts);
        setPriceHistory(d.priceHistory);
        setThreshold(String(d.route.priceThreshold));
        setOutboundFrom(d.route.outboundFrom);
        setOutboundTo(d.route.outboundTo);
        setReturnFrom(d.route.returnFrom ?? "");
        setReturnTo(d.route.returnTo ?? "");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleUpdateThreshold() {
    setSaving(true); setError("");
    const res = await fetch(`/api/routes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priceThreshold: parseFloat(threshold) }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error); } else { setRoute((r) => r && { ...r, priceThreshold: data.priceThreshold }); }
    setSaving(false);
  }

  async function handleUpdateDates() {
    setSavingDates(true); setDateError("");
    const body: Record<string, string> = { outboundFrom, outboundTo };
    if (route?.tripType === "ROUND_TRIP") {
      body.returnFrom = returnFrom;
      body.returnTo = returnTo;
    }
    const res = await fetch(`/api/routes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setDateError(data.error);
    } else {
      setRoute((r) => r && {
        ...r,
        outboundFrom: data.outboundFrom,
        outboundTo: data.outboundTo,
        ...(route?.tripType === "ROUND_TRIP" && { returnFrom, returnTo }),
      });
    }
    setSavingDates(false);
  }

  async function handleToggleStatus() {
    if (!route) return;
    const next = route.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch(`/api/routes/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const data = await res.json();
    if (res.ok) setRoute((r) => r && { ...r, status: data.status });
  }

  async function handleDelete() {
    setDeleting(true);
    await fetch(`/api/routes/${id}`, { method: "DELETE" });
    router.push("/routes");
  }

  if (loading) return <div className="px-4 py-6 text-center text-tinta">Carregando…</div>;
  if (!route) return <div className="px-4 py-6 text-center text-red-700">Rota não encontrada</div>;

  const isExpired = route.status === "EXPIRED";
  const dateInputClass = "min-w-0 flex-1 border border-tinta/40 rounded-sm px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-azul disabled:opacity-60";

  return (
    <div className="px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/routes" className="text-tinta text-xl">←</Link>
        <h1 className="text-xl font-bold">{route.originCode} → {route.destinationCode}</h1>
      </div>

      <div className="bg-folha rounded-sm border p-4">
        <h2 className="mb-3 text-sm font-semibold text-tinta">Preços encontrados</h2>
        <PriceChart points={priceHistory} limit={route.priceThreshold} />
      </div>

      <div className="bg-folha rounded-sm border p-4 space-y-3">
        <h2 className="text-sm font-semibold text-tinta">Preço máximo</h2>
        <div className="flex gap-2">
          <input type="number" value={threshold} onChange={(e) => setThreshold(e.target.value)} disabled={isExpired} className="flex-1 border rounded-sm px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-azul disabled:opacity-60" />
          <button onClick={handleUpdateThreshold} disabled={saving || isExpired} className="px-4 py-2 bg-azul text-white text-sm rounded-sm disabled:opacity-50 hover:bg-tinta">
            {saving ? "…" : "Salvar"}
          </button>
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>

      <div className="bg-folha rounded-sm border p-4 space-y-3">
        <h2 className="text-sm font-semibold text-tinta">Datas</h2>
        <div>
          <label className="block text-sm text-tinta mb-1">Período de ida</label>
          <div className="flex flex-col gap-2 min-[400px]:flex-row">
            <input type="date" value={outboundFrom} onChange={(e) => setOutboundFrom(e.target.value)} disabled={isExpired} className={dateInputClass} />
            <input type="date" value={outboundTo} onChange={(e) => setOutboundTo(e.target.value)} disabled={isExpired} className={dateInputClass} />
          </div>
        </div>
        {route.tripType === "ROUND_TRIP" && (
          <div>
            <label className="block text-sm text-tinta mb-1">Período de volta</label>
            <div className="flex flex-col gap-2 min-[400px]:flex-row">
              <input type="date" value={returnFrom} onChange={(e) => setReturnFrom(e.target.value)} disabled={isExpired} className={dateInputClass} />
              <input type="date" value={returnTo} onChange={(e) => setReturnTo(e.target.value)} disabled={isExpired} className={dateInputClass} />
            </div>
          </div>
        )}
        {dateError && <p className="text-sm text-red-700">{dateError}</p>}
        <button onClick={handleUpdateDates} disabled={savingDates || isExpired} className="w-full px-4 py-2 bg-azul text-white text-sm rounded-sm disabled:opacity-50 hover:bg-tinta">
          {savingDates ? "…" : "Salvar"}
        </button>
      </div>

      <div className="bg-folha rounded-sm border p-4">
        <h2 className="text-sm font-semibold text-tinta mb-3">Ações</h2>
        <div className="flex gap-2">
          {!isExpired && (
            <button onClick={handleToggleStatus} className="flex-1 border rounded-sm py-2 text-sm font-medium hover:bg-mesa">
              {route.status === "ACTIVE" ? "⏸ Pausar" : "▶ Retomar"}
            </button>
          )}
          <button onClick={() => setConfirmDelete(true)} className="flex-1 border border-red-200 text-red-700 rounded-sm py-2 text-sm font-medium hover:bg-red-50">
            🗑 Excluir
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="bg-red-50 border border-red-200 rounded-sm p-4 space-y-3">
          <p className="text-sm font-medium text-red-800">Confirmar exclusão da rota e todo o histórico?</p>
          <div className="flex gap-2">
            <button onClick={handleDelete} disabled={deleting} className="flex-1 bg-red-600 text-white rounded-sm py-2 text-sm font-medium disabled:opacity-50">
              {deleting ? "Excluindo…" : "Sim, excluir"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="flex-1 border rounded-sm py-2 text-sm font-medium">Cancelar</button>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-tinta mb-3">Alertas recentes</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-tinta text-center py-4">Nenhum alerta enviado ainda</p>
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li key={a.id} className="bg-folha rounded-sm border p-3">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-azul">R$ {a.priceFound.toLocaleString("pt-BR")}</p>
                    <p className="text-sm text-tinta">{a.airline} · {formatDay(a.departureDate)}</p>
                  </div>
                  <a href={a.bookingLink} target="_blank" rel="noopener noreferrer" className="text-sm text-azul underline">Ver passagem</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
