import type { AppPrincipal } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function ensurePrincipalAccount(principal: AppPrincipal) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.appUser.upsert({
      where: { id: principal.userId },
      create: { id: principal.userId, email: principal.email },
      update: { email: principal.email },
    });
    const balance = await tx.balanceProjection.upsert({
      where: { userId: principal.userId },
      create: { userId: principal.userId },
      update: {},
    });
    return { user, balance };
  });
}

export async function getAccountSnapshot(principal: AppPrincipal) {
  await ensurePrincipalAccount(principal);
  const [balance, orders] = await prisma.$transaction([
    prisma.balanceProjection.findUniqueOrThrow({ where: { userId: principal.userId } }),
    prisma.merchantOrder.findMany({
      where: { userId: principal.userId },
      include: { store: { select: { name: true, slug: true } }, components: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
  ]);
  return { balance, orders };
}
