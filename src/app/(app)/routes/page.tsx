import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDay } from "@/lib/dates";
import { prisma } from "@/lib/db/client";
import { getRouteLimit } from "@/lib/plans/limits";
import { redirect } from "next/navigation";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Ativa",
  PAUSED: "Pausada",
  EXPIRED: "Expirada",
};

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  PAUSED: "bg-yellow-100 text-yellow-700",
  EXPIRED: "bg-gray-100 text-gray-500",
};

export default async function RoutesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const routes = await prisma.route.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      alerts: { orderBy: { sentAt: "desc" }, take: 1, select: { priceFound: true, sentAt: true } },
    },
  });

  const activeCount = routes.filter((r) => r.status !== "EXPIRED").length;
  const limit = getRouteLimit(user.planTier);
  const limitReached = activeCount >= limit;

  return (
    <div className="px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Minhas Rotas</h1>
        {!limitReached && (
          <Link
            href="/routes/new"
            className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            + Nova rota
          </Link>
        )}
      </div>

      {limitReached && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
          <p className="text-sm font-medium text-amber-800">
            Limite do plano gratuito atingido ({limit} rotas)
          </p>
          <p className="text-xs text-amber-700 mt-1">
            Para monitorar mais rotas, entre em contato para fazer upgrade.
          </p>
        </div>
      )}

      {routes.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-5xl mb-4">🛫</div>
          <p className="font-medium">Nenhuma rota monitorada</p>
          <p className="text-sm mt-1">Crie sua primeira rota para começar a receber alertas</p>
          <Link
            href="/routes/new"
            className="inline-block mt-4 bg-blue-600 text-white text-sm font-semibold px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Criar rota
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {routes.map((route) => (
            <li key={route.id}>
              <Link href={`/routes/${route.id}`} className="block bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-base">
                    {route.originCode} → {route.destinationCode}
                  </span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLOR[route.status]}`}>
                    {STATUS_LABEL[route.status]}
                  </span>
                </div>
                <div className="text-sm text-gray-500 space-y-0.5">
                  <p>
                    {route.tripType === "ROUND_TRIP" ? "Ida e volta" : "Somente ida"} ·{" "}
                    Limite: <span className="font-medium text-gray-700">R$ {Number(route.priceThreshold).toLocaleString("pt-BR")}</span>
                  </p>
                  <p>
                    {formatDay(route.outboundFrom)} –{" "}
                    {formatDay(route.outboundTo)}
                  </p>
                  {route.alerts[0] && (
                    <p className="text-green-600 text-xs font-medium">
                      Último alerta: R$ {Number(route.alerts[0].priceFound).toLocaleString("pt-BR")}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
