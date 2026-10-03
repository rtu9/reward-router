import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  balanceProjections,
  conversionComponents,
  merchantOrders,
  outboxMessages,
  reconciliationCases,
  settlementEvidence,
} from "@/db/schema";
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
    const amountPaise = BigInt(record.amountPaise);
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

      // Record settlement evidence
      const existingEvidence = (
        await tx
          .select()
          .from(settlementEvidence)
          .where(and(eq(settlementEvidence.network, network), eq(settlementEvidence.settlementId, record.settlementId)))
      )[0];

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

      // Update component
      const settledRewardPaise = component.pendingRewardPaise;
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

      await tx.update(merchantOrders).set({ status: "settled", updatedAt: now }).where(eq(merchantOrders.id, order.id));

      // Delta: pending decreases by pendingRewardPaise, redeemable increases
      const pendingDelta = -settledRewardPaise;
      const settledDelta = settledRewardPaise;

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
