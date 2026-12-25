import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDay, formatMoment } from "@/lib/dates";
import { prisma } from "@/lib/db/client";
import { redirect } from "next/navigation";

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const limit = 20;
  const skip = (page - 1) * limit;

  const routeIds = (
    await prisma.route.findMany({
      where: { userId: user.id },
      select: { id: true },
    })
  ).map((r) => r.id);

  const [alerts, total] = await Promise.all([
    prisma.alert.findMany({
      where: { routeId: { in: routeIds } },
      orderBy: { sentAt: "desc" },
      skip,
      take: limit,
      include: {
        route: { select: { originCode: true, destinationCode: true, tripType: true } },
      },
    }),
    prisma.alert.count({ where: { routeId: { in: routeIds } } }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-bold mb-6">Histórico de Alertas</h1>

      {alerts.length === 0 ? (
        <div className="text-center py-16 text-tinta">
          <div className="text-5xl mb-4">🔔</div>
          <p className="font-medium">Nenhum alerta enviado ainda</p>
          <p className="text-sm mt-1">
            Quando encontrarmos passagens abaixo do seu limite, você verá aqui
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {alerts.map((a) => (
              <li key={a.id} className="bg-folha rounded-sm border border-tinta/40 p-4">
                <div className="flex justify-between items-start mb-1">
                  <span className="font-semibold">
                    {a.route.originCode} → {a.route.destinationCode}
                  </span>
                  <span className="text-sm text-tinta">
                    {formatMoment(a.sentAt)}
                  </span>
                </div>
                <p className="text-azul font-bold text-lg">
                  R$ {Number(a.priceFound).toLocaleString("pt-BR")}
                </p>
                <p className="text-sm text-tinta mt-0.5">
                  {a.airline} · {formatDay(a.departureDate)}
                  {a.returnDate && ` → ${formatDay(a.returnDate)}`}
                </p>
                <a
                  href={a.bookingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 text-sm text-azul underline"
                >
                  Ver passagem →
                </a>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="flex justify-center gap-3 mt-6 text-sm">
              {page > 1 && (
                <a href={`/alerts?page=${page - 1}`} className="text-azul">← Anterior</a>
              )}
              <span className="text-tinta">{page} / {totalPages}</span>
              {page < totalPages && (
                <a href={`/alerts?page=${page + 1}`} className="text-azul">Próximo →</a>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
