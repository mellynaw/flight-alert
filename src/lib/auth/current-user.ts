import type { User } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

/** Usuário da sessão, ou null se a conta foi excluída ou bloqueada depois do login. */
export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findFirst({ where: { id: session.userId, status: "ACTIVE" } });
}
