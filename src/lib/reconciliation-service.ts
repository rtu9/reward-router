import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  balanceProjections,
  clicks,
  conversionComponents,
  merchantOrders,
  outboxMessages,
  reconciliationCases,
  settlementEvidence,
} from "@/db/schema";
import { assertSqlPaise, capRewardPaise, rewardSplitBigInt } from "@/lib/money";
import { appendLedgerMutation } from "@/lib/reward-ledger";

export interface SettlementRecord {
  settlementId: string;
  externalOrderId: string;
  externalComponentId?: string;
  amountPaise: bigint | number;
  settledAt: string;
}

export interface SettlementBatchResult {
  settlementBatchId: string;
  processedCount: number;
  settledCount: number;
  unresolvedCount: number;
}

export async function ingestSettlementBatch(
  network: string,
  records: SettlementRecord[],
): Promise<SettlementBatchResult> {
  const db = await getDb();
  let settledCount = 0;
  let unresolvedCount = 0;
  const now = new Date();
  const batchId = randomUUID();

  for (const record of records) {
    const settledAt = new Date(record.settledAt);
    const amountPaise = assertSqlPaise(BigInt(record.amountPaise), "INVALID_SETTLEMENT_AMOUNT");
    if (!record.settlementId || !record.externalOrderId) throw new Error("INVALID_SETTLEMENT_RECORD");
    if (!Number.isFinite(settledAt.getTime())) throw new Error("INVALID_SETTLED_AT");
    if (amountPaise <= 0n) throw new Error("INVALID_SETTLEMENT_AMOUNT");
    const evidenceHash = createHash("sha256")
      .update(
        JSON.stringify({
          network,
          ...record,
          amountPaise: record.amountPaise.toString(),
        }),
      )
      .digest("hex");

    await db.transaction(async (tx) => {
      // 1. Locate the merchant order and/or conversion component
      const order = (
        await tx
          .select()
          .from(merchantOrders)
          .where(and(eq(merchantOrders.network, network), eq(merchantOrders.externalOrderId, record.externalOrderId)))
      )[0];

      if (!order) {
        // Fail closed: record reconciliation case
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          network,
          reason: "UNMATCHED_SETTLEMENT_ORDER",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      const click = (await tx.select().from(clicks).where(eq(clicks.id, order.clickId)))[0];
      if (!click || (click.maxCashbackPaise !== null && click.maxCashbackPaise <= 0n)) {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "MISSING_CLICK_EVIDENCE",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      // Find matching component
      const components = await tx
        .select()
        .from(conversionComponents)
        .where(
          record.externalComponentId
            ? and(
                eq(conversionComponents.orderId, order.id),
                eq(conversionComponents.externalComponentId, record.externalComponentId),
              )
            : eq(conversionComponents.orderId, order.id),
        );

      if (components.length === 0) {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "UNMATCHED_SETTLEMENT_COMPONENT",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }
      if (!record.externalComponentId && components.length !== 1) {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "AMBIGUOUS_SETTLEMENT_COMPONENT",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      const component = components[0];
      if (!component) {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "UNMATCHED_SETTLEMENT_COMPONENT",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      if (component.status === "settled") {
        // Already settled, idempotent no-op
        return;
      }
      if (component.status === "rejected") {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "SETTLEMENT_FOR_REJECTED_COMPONENT",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      // Record settlement evidence
      const existingEvidence = (
        await tx
          .select()
          .from(settlementEvidence)
          .where(and(eq(settlementEvidence.network, network), eq(settlementEvidence.settlementId, record.settlementId)))
      )[0];

      if (
        existingEvidence &&
        (existingEvidence.evidenceHash !== evidenceHash ||
          existingEvidence.amountPaise !== amountPaise ||
          existingEvidence.settledAt.getTime() !== settledAt.getTime())
      ) {
        await tx.insert(reconciliationCases).values({
          id: randomUUID(),
          userId: order.userId,
          network,
          reason: "SETTLEMENT_ID_COLLISION",
          status: "unresolved",
          evidenceHash,
          updatedAt: now,
        });
        unresolvedCount += 1;
        return;
      }

      if (!existingEvidence) {
        await tx.insert(settlementEvidence).values({
          id: randomUUID(),
          network,
          settlementId: record.settlementId,
          evidenceHash,
          amountPaise,
          settledAt,
        });
      }

      const orderComponents = await tx
        .select()
        .from(conversionComponents)
        .where(eq(conversionComponents.orderId, order.id));
      const rewardAlreadyAttributed = orderComponents
        .filter((candidate) => candidate.id !== component.id)
        .reduce(
          (total, candidate) =>
            total +
            (candidate.status === "pending" || candidate.status === "approved"
              ? candidate.pendingRewardPaise
              : candidate.status === "settled"
                ? candidate.redeemableRewardPaise
                : 0n),
          0n,
        );
      const split = rewardSplitBigInt(amountPaise, click.platformFeeBps);
      const remainingCap =
        click.maxCashbackPaise === null ? undefined : click.maxCashbackPaise - rewardAlreadyAttributed;
      const settledRewardPaise =
        remainingCap === undefined
          ? split.userRewardPaise
          : remainingCap > 0n
            ? capRewardPaise(split.userRewardPaise, remainingCap)
            : 0n;
      const pendingDelta = -component.pendingRewardPaise;
      const settledDelta = settledRewardPaise;

      // Update component
      await tx
        .update(conversionComponents)
        .set({
          status: "settled",
          settledCommissionPaise: amountPaise,
          pendingRewardPaise: 0n,
          redeemableRewardPaise: settledRewardPaise,
          updatedAt: now,
        })
        .where(eq(conversionComponents.id, component.id));

      const allComponentsSettled = orderComponents.every(
        (candidate) =>
          candidate.id === component.id || candidate.status === "settled" || candidate.status === "rejected",
      );
      await tx
        .update(merchantOrders)
        .set({ status: allComponentsSettled ? "settled" : order.status, updatedAt: now })
        .where(eq(merchantOrders.id, order.id));

      // Delta: pending decreases by pendingRewardPaise, redeemable increases
      // Check current debt
      let balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, order.userId)))[0];
      if (!balance) {
        await tx.insert(balanceProjections).values({ userId: order.userId, updatedAt: now });
        balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, order.userId)))[0];
      }
      const currentDebt = balance?.debtPaise ?? 0n;
      const debtPayment = currentDebt < settledDelta ? currentDebt : settledDelta;
      const redeemableDelta = settledDelta - debtPayment;
      const debtDelta = -debtPayment;

      // Apply pending delta
      await appendLedgerMutation({
        idempotencyKey: `${network}:${record.settlementId}:${component.id}:pending_settle`,
        userId: order.userId,
        kind: "PENDING_DELTA",
        referenceType: "settlement",
        referenceId: record.settlementId,
        pendingDeltaPaise: pendingDelta,
      });

      // Apply redeemable delta
      await appendLedgerMutation({
        idempotencyKey: `${network}:${record.settlementId}:${component.id}:redeemable_settle`,
        userId: order.userId,
        kind: "REDEEMABLE_DELTA",
        referenceType: "settlement",
        referenceId: record.settlementId,
        redeemableDeltaPaise: redeemableDelta,
        lifetimeDeltaPaise: settledDelta,
        debtDeltaPaise: debtDelta,
      });

      // Outbox message
      await tx.insert(outboxMessages).values({
        id: randomUUID(),
        topic: "affiliate.settlement.applied",
        messageKey: `${network}:${record.settlementId}:${component.id}`,
        payload: JSON.stringify({
          network,
          settlementId: record.settlementId,
          orderId: order.id,
          userId: order.userId,
          amountPaise: amountPaise.toString(),
          settledRewardPaise: settledRewardPaise.toString(),
          settledAt: record.settledAt,
        }),
        status: "pending",
        availableAt: now,
        attempts: 0,
        createdAt: now,
      });

      settledCount += 1;
    });
  }

  return {
    settlementBatchId: batchId,
    processedCount: records.length,
    settledCount,
    unresolvedCount,
  };
}

export async function listReconciliationCases() {
  const db = await getDb();
  return db.select().from(reconciliationCases).orderBy(desc(reconciliationCases.createdAt));
}
