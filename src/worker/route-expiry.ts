import { prisma } from "@/lib/db/client";
import { today } from "@/lib/dates";

export async function expireRoutes(now: Date = new Date()): Promise<void> {
  const result = await prisma.route.updateMany({
    where: {
      status: { in: ["ACTIVE", "PAUSED"] },
      // O último dia do período ainda vale.
      outboundTo: { lt: today(now) },
    },
    data: { status: "EXPIRED" },
  });

  if (result.count > 0) {
    console.log(`[expiry] ${result.count} rota(s) expirada(s)`);
  }
}
