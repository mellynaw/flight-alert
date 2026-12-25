"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function VerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phone = searchParams.get("phone") ?? "";

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Código inválido");
        return;
      }
      router.push("/routes");
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResending(true);
    setError("");
    try {
      await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, consent: true }),
      });
      setResent(true);
      setTimeout(() => setResent(false), 5000);
    } catch {
      setError("Não foi possível reenviar o código.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">💬</div>
          <h1 className="text-2xl font-bold">Verificar código</h1>
          <p className="text-tinta text-sm mt-1">
            Enviamos um código para <strong>{phone}</strong> via WhatsApp
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="code">
              Código de 6 dígitos
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              required
              className="w-full border border-tinta/40 rounded-sm px-4 py-3 text-center text-2xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-azul"
            />
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 rounded-sm px-4 py-2">{error}</p>
          )}
          {resent && (
            <p className="text-sm text-azul bg-folha rounded-sm px-4 py-2">
              Código reenviado!
            </p>
          )}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full bg-azul text-white font-semibold py-3 rounded-sm disabled:opacity-50 hover:bg-tinta transition-colors"
          >
            {loading ? "Verificando…" : "Entrar"}
          </button>
        </form>

        <p className="text-center text-sm text-tinta mt-6">
          Não recebeu?{" "}
          <button
            onClick={handleResend}
            disabled={resending}
            className="text-azul underline disabled:opacity-50"
          >
            {resending ? "Reenviando…" : "Reenviar código"}
          </button>
        </p>
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando…</div>}>
      <VerifyForm />
    </Suspense>
  );
}
