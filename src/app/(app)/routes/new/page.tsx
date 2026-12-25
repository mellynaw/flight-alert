"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewRoutePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    tripType: "ONE_WAY" as "ONE_WAY" | "ROUND_TRIP",
    originCode: "",
    destinationCode: "",
    priceThreshold: "",
    outboundFrom: "",
    outboundTo: "",
    returnFrom: "",
    returnTo: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const body: Record<string, unknown> = {
      tripType: form.tripType,
      originCode: form.originCode.toUpperCase(),
      destinationCode: form.destinationCode.toUpperCase(),
      priceThreshold: parseFloat(form.priceThreshold),
      outboundFrom: form.outboundFrom,
      outboundTo: form.outboundTo,
    };

    if (form.tripType === "ROUND_TRIP") {
      body.returnFrom = form.returnFrom;
      body.returnTo = form.returnTo;
    }

    try {
      const res = await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao criar rota");
        return;
      }
      router.push("/routes");
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass = "w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase placeholder:normal-case";

  return (
    <div className="px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/routes" className="text-gray-400 hover:text-gray-600 text-xl">←</Link>
        <h1 className="text-xl font-bold">Nova Rota</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium mb-2">Tipo de viagem</label>
          <div className="flex rounded-lg border border-gray-300 overflow-hidden">
            {(["ONE_WAY", "ROUND_TRIP"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => set("tripType", type)}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                  form.tripType === type
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {type === "ONE_WAY" ? "Somente ida" : "Ida e volta"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Origem (IATA)</label>
            <input
              type="text"
              placeholder="GRU"
              maxLength={3}
              value={form.originCode}
              onChange={(e) => set("originCode", e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Destino (IATA)</label>
            <input
              type="text"
              placeholder="LIS"
              maxLength={3}
              value={form.destinationCode}
              onChange={(e) => set("destinationCode", e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Preço máximo (R$)</label>
          <input
            type="number"
            placeholder="2500"
            min="1"
            step="0.01"
            value={form.priceThreshold}
            onChange={(e) => set("priceThreshold", e.target.value)}
            required
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Período de ida</label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">De</label>
              <input type="date" value={form.outboundFrom} onChange={(e) => set("outboundFrom", e.target.value)} required className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Até</label>
              <input type="date" value={form.outboundTo} onChange={(e) => set("outboundTo", e.target.value)} required className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        </div>

        {form.tripType === "ROUND_TRIP" && (
          <div>
            <label className="block text-sm font-medium mb-2">Período de volta</label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500">De</label>
                <input type="date" value={form.returnFrom} onChange={(e) => set("returnFrom", e.target.value)} required className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Até</label>
                <input type="date" value={form.returnTo} onChange={(e) => set("returnTo", e.target.value)} required className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white font-semibold py-3 rounded-lg disabled:opacity-50 hover:bg-blue-700 transition-colors"
        >
          {loading ? "Criando…" : "Criar rota"}
        </button>
      </form>
    </div>
  );
}
