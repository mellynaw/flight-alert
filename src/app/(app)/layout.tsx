import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen flex flex-col max-w-lg mx-auto">
      <main className="flex-1 pb-20">{children}</main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-area-bottom">
        <div className="max-w-lg mx-auto flex">
          <Link
            href="/routes"
            className="flex-1 flex flex-col items-center py-3 text-xs text-gray-500 hover:text-blue-600"
          >
            <span className="text-xl mb-0.5">🗺️</span>
            Rotas
          </Link>
          <Link
            href="/alerts"
            className="flex-1 flex flex-col items-center py-3 text-xs text-gray-500 hover:text-blue-600"
          >
            <span className="text-xl mb-0.5">🔔</span>
            Alertas
          </Link>
          <Link
            href="/account"
            className="flex-1 flex flex-col items-center py-3 text-xs text-gray-500 hover:text-blue-600"
          >
            <span className="text-xl mb-0.5">👤</span>
            Conta
          </Link>
        </div>
      </nav>
    </div>
  );
}
