import { PlanTier } from "@prisma/client";

export function getRouteLimit(tier: PlanTier): number {
  if (tier === PlanTier.PAID) return Infinity;
  return parseInt(process.env.FREE_TIER_ROUTE_LIMIT ?? "2", 10);
}

export async function hasReachedRouteLimit(
  userId: string,
  tier: PlanTier,
  prismaClient: { route: { count: (args: object) => Promise<number> } }
): Promise<boolean> {
  const limit = getRouteLimit(tier);
  if (limit === Infinity) return false;
  const count = await prismaClient.route.count({
    where: { userId, status: { in: ["ACTIVE", "PAUSED"] } },
  });
  return count >= limit;
}
