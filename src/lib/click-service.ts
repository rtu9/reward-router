import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appUsers, balanceProjections, clicks, outboxMessages } from "@/db/schema";
import type { AppPrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import type { StoreRecord } from "@/lib/repository/types";
import { appendTransactionEvent } from "@/lib/transaction-events";

export async function createTrackedDestination(principal: AppPrincipal, store: StoreRecord) {
  const maxCashbackPaise = store.maxCashbackPaise;
  if (maxCashbackPaise === null) throw new Error("INVALID_MAX_CASHBACK");
  const config = getRuntimeConfig();
  const clickId = randomUUID();
  const trackingToken = randomBytes(24).toString("base64url");
  const now = new Date();
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
    const user = (await tx.select().from(appUsers).where(eq(appUsers.id, principal.userId)))[0];
    if (user)
      await tx
        .update(appUsers)
        .set({ email: principal.email, updatedAt: now })
        .where(eq(appUsers.id, principal.userId));
    else
      await tx
        .insert(appUsers)
        .values({ id: principal.userId, email: principal.email, createdAt: now, updatedAt: now });
    const balance = (
      await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, principal.userId))
    )[0];
    if (!balance) await tx.insert(balanceProjections).values({ userId: principal.userId, updatedAt: now });
    await tx.insert(clicks).values({
      id: clickId,
      trackingToken,
      userId: principal.userId,
      storeId: store.id,
      storeSlug: store.slug,
      network: store.network,
      platformFeeBps: config.defaultPlatformFeeBps,
      maxCashbackPaise: BigInt(maxCashbackPaise),
      createdAt: now,
    });
    await appendTransactionEvent(
      {
        eventKey: `click:${clickId}`,
        aggregateType: "click",
        aggregateId: clickId,
        eventType: "CLICK_TRACKED",
        userId: principal.userId,
        payload: {
          clickId,
          trackingToken,
          storeId: store.id,
          storeSlug: store.slug,
          network: store.network,
          platformFeeBps: config.defaultPlatformFeeBps,
          maxCashbackPaise: maxCashbackPaise.toString(),
        },
        occurredAt: now,
      },
      tx,
    );
    await tx.insert(outboxMessages).values({
      id: randomUUID(),
      topic: "affiliate.click.created",
      messageKey: clickId,
      payload: JSON.stringify({
        clickId,
        userId: principal.userId,
        storeId: store.id,
        network: store.network,
        createdAt: now.toISOString(),
      }),
      status: "pending",
      availableAt: now,
      attempts: 0,
      createdAt: now,
    });
  });
  const destination = new URL(store.destinationUrl);
  destination.searchParams.set(store.trackingParameter, trackingToken);
  return { clickId, trackingToken, destination: destination.toString() };
}
