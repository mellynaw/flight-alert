"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PaperPlane } from "@/components/PaperPlane";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!consent) {
      setError("Você deve aceitar os termos para continuar");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, consent }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao enviar código");
        return;
      }
      router.push(`/verify?phone=${encodeURIComponent(phone)}`);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <PaperPlane className="mx-auto mb-4 w-32 -rotate-6" />
          <h1 className="text-2xl font-bold">Flight Alert</h1>
          <p className="text-tinta text-sm mt-1">
            Alertas de passagens aéreas via WhatsApp
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="phone">
              Número do WhatsApp
            </label>
            <input
              id="phone"
              type="tel"
              placeholder="+5511999990000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full border border-tinta/40 rounded-sm px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-azul"
            />
            <p className="text-sm text-tinta mt-1">
              Formato internacional: +55 + DDD + número
            </p>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-tinta/40 text-azul"
            />
            <span className="text-sm text-tinta">
              Concordo com a{" "}
              <a href="/privacidade" className="text-azul underline">
                Política de Privacidade
              </a>{" "}
              e autorizo o envio de mensagens via WhatsApp
            </span>
          </label>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 rounded-sm px-4 py-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !phone || !consent}
            className="w-full bg-azul text-white font-semibold py-3 rounded-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-tinta transition-colors"
          >
            {loading ? "Enviando…" : "Receber código"}
          </button>
        </form>
        <p className="mt-6 text-center">
          <Link href="/demo" className="font-bold underline underline-offset-4">Ver a demonstração, sem cadastro</Link>
        </p>
      </div>
    </main>
  );
}
