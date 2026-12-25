"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface UserProfile {
  id: string; phone: string; name: string | null;
  planTier: string; activeRouteCount: number; freeRouteLimit: number | null;
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/users/me", { signal: ac.signal })
      .then((r) => r.json())
      .then((d) => { setUser(d); setName(d.name ?? ""); })
      .catch(() => {});
    return () => ac.abort();
  }, []);

  async function handleSaveName() {
    const savedName = name;
    setSaving(true);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: savedName }),
      });
      if (res.ok) {
        setUser((u) => (u ? { ...u, name: savedName } : u));
        setName(savedName);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  async function handleDeleteAccount() {
    setDeleting(true); setError("");
    const res = await fetch("/api/users/me", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    });
    if (res.ok) { router.push("/login"); }
    else { const d = await res.json(); setError(d.error); setDeleting(false); }
  }

  if (!user) return <div className="px-4 py-6 text-center text-tinta">Carregando…</div>;

  return (
    <div className="px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Minha Conta</h1>
        {user.name && (
          <p className="text-tinta mt-0.5">Olá, {user.name}</p>
        )}
      </div>

      <div className="bg-folha rounded-sm border p-4 space-y-3">
        <p className="text-sm text-tinta font-semibold">WhatsApp</p>
        <p className="font-medium">{user.phone}</p>

        <div>
          <label className="text-sm text-tinta font-semibold block mb-1">Nome</label>
          <div className="flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="flex-1 border rounded-sm px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-azul" />
            <button onClick={handleSaveName} disabled={saving} className="px-3 py-2 bg-azul text-white text-sm rounded-sm disabled:opacity-50 hover:bg-tinta">{saving ? "…" : "Salvar"}</button>
          </div>
        </div>
      </div>

      <div className="bg-folha rounded-sm border p-4">
        <p className="text-sm text-tinta font-semibold mb-1">Plano</p>
        <p className="font-medium">{user.planTier === "FREE" ? "Gratuito" : "Pago"}</p>
        <p className="text-sm text-tinta mt-0.5">
          {user.activeRouteCount} / {user.freeRouteLimit ?? "∞"} rotas ativas
        </p>
        {user.planTier === "FREE" && (
          <p className="text-sm text-azul mt-2">O upgrade ainda é feito manualmente por quem administra o app.</p>
        )}
      </div>

      <button onClick={handleLogout} disabled={loggingOut} className="w-full border border-tinta/40 rounded-sm py-3 text-sm font-medium text-tinta hover:bg-mesa disabled:opacity-50">
        {loggingOut ? "Saindo…" : "Sair da conta"}
      </button>

      {!confirmDelete ? (
        <button onClick={() => setConfirmDelete(true)} className="w-full border border-red-200 text-red-700 rounded-sm py-3 text-sm font-medium hover:bg-red-50">
          Excluir minha conta
        </button>
      ) : (
        <div className="bg-red-50 border border-red-200 rounded-sm p-4 space-y-3">
          <p className="text-sm font-medium text-red-800">
            Isso excluirá permanentemente sua conta, todas as rotas e histórico de alertas (LGPD).
          </p>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button onClick={handleDeleteAccount} disabled={deleting} className="flex-1 bg-red-600 text-white rounded-sm py-2 text-sm font-medium disabled:opacity-50">
              {deleting ? "Excluindo…" : "Confirmar exclusão"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="flex-1 border rounded-sm py-2 text-sm font-medium">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
