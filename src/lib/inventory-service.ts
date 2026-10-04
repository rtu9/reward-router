import { and, asc, count, eq, gt, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { giftCardInventory } from "@/db/schema";
import { getRewardRuntimeConfig } from "@/lib/config/runtime";

export async function listAvailableGiftCardInventory() {
  const { rewardIssuer } = getRewardRuntimeConfig();
  const db = await getDb();
  return db
    .select({
      issuer: giftCardInventory.issuer,
      denominationPaise: giftCardInventory.denominationPaise,
      available: count(),
    })
    .from(giftCardInventory)
    .where(
      and(
        eq(giftCardInventory.issuer, rewardIssuer),
        eq(giftCardInventory.status, "available"),
        or(isNull(giftCardInventory.expiresAt), gt(giftCardInventory.expiresAt, new Date())),
      ),
    )
    .groupBy(giftCardInventory.issuer, giftCardInventory.denominationPaise)
    .orderBy(asc(giftCardInventory.issuer), asc(giftCardInventory.denominationPaise));
}
