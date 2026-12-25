import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

// Também em produção: o Next separa páginas e API em pacotes, e cada um abriria
// seu próprio conjunto de conexões.
globalForPrisma.prisma = prisma;
