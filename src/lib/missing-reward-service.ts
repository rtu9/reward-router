import { createHash, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { reconciliationCases, stores } from "@/db/schema";
import type { AppPrincipal } from "@/lib/auth";
import { assertSqlPaise } from "@/lib/money";
import { appendTransactionEvent } from "@/lib/transaction-events";

export interface MissingRewardClaimInput {
  storeSlug: string;
  externalOrderId: string;
  purchasedAt: string;
  orderAmountPaise: bigint | number;
}

export interface MissingRewardClaimResult {
  status: "recorded" | "replayed";
  caseId: string;
}

export async function submitMissingRewardClaim(
  principal: AppPrincipal,
  input: MissingRewardClaimInput,
): Promise<MissingRewardClaimResult> {
  const storeSlug = input.storeSlug.trim().toLowerCase();
  const externalOrderId = input.externalOrderId.trim();
  const purchasedAt = new Date(input.purchasedAt);
  const orderAmountPaise = assertSqlPaise(BigInt(input.orderAmountPaise), "INVALID_ORDER_AMOUNT");
  if (!storeSlug || storeSlug.length > 120) throw new Error("INVALID_STORE_SLUG");
  if (!externalOrderId || externalOrderId.length > 200) throw new Error("INVALID_ORDER_ID");
  if (!Number.isFinite(purchasedAt.getTime()) || purchasedAt.getTime() > Date.now()) {
    throw new Error("INVALID_PURCHASE_DATE");
  }
  if (orderAmountPaise <= 0n) throw new Error("INVALID_ORDER_AMOUNT");

  const db = await getDb();
  const store = (await db.select().from(stores).where(eq(stores.slug, storeSlug)))[0];
  if (!store) throw new Error("STORE_NOT_FOUND");

  const claimPayload = {
    userId: principal.userId,
    storeSlug: store.slug,
    storeId: store.id,
    network: store.network,
    externalOrderId,
    purchasedAt: purchasedAt.toISOString(),
    orderAmountPaise: orderAmountPaise.toString(),
  };
  const serializedPayload = JSON.stringify(claimPayload);
  const evidenceHash = createHash("sha256").update(serializedPayload, "utf8").digest("hex");
  const eventKey = `missing-reward:${principal.userId}:${evidenceHash}`;
  const now = new Date();

  return db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
    const existing = (
      await tx
        .select()
        .from(reconciliationCases)
        .where(
          and(
            eq(reconciliationCases.userId, principal.userId),
            eq(reconciliationCases.reason, "USER_MISSING_REWARD"),
            eq(reconciliationCases.evidenceHash, evidenceHash),
          ),
        )
    )[0];
    const caseId = existing?.id ?? randomUUID();

    await appendTransactionEvent(
      {
        eventKey,
        aggregateType: "reconciliation_case",
        aggregateId: caseId,
        eventType: "MISSING_REWARD_CLAIM_SUBMITTED",
        userId: principal.userId,
        payload: {
          storeSlug: store.slug,
          storeId: store.id,
          network: store.network,
          externalOrderId,
          purchasedAt: purchasedAt.toISOString(),
          orderAmountPaise: orderAmountPaise.toString(),
          status: "unresolved",
        },
        occurredAt: purchasedAt,
      },
      tx,
    );

    if (existing) return { status: "replayed", caseId };

    await tx.insert(reconciliationCases).values({
      id: caseId,
      userId: principal.userId,
      storeId: store.id,
      network: store.network,
      reason: "USER_MISSING_REWARD",
      status: "unresolved",
      externalOrderId,
      requestedAmountPaise: orderAmountPaise,
      occurredAt: purchasedAt,
      evidenceHash,
      evidencePayload: serializedPayload,
      updatedAt: now,
    });

    return { status: "recorded", caseId };
  });
}
