import { and, asc, count, eq, gt, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { giftCardInventory } from "@/db/schema";

export async function listAvailableGiftCardInventory() {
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
        eq(giftCardInventory.status, "available"),
        or(isNull(giftCardInventory.expiresAt), gt(giftCardInventory.expiresAt, new Date())),
      ),
    )
    .groupBy(giftCardInventory.issuer, giftCardInventory.denominationPaise)
    .orderBy(asc(giftCardInventory.issuer), asc(giftCardInventory.denominationPaise));
}
