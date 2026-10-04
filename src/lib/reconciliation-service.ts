import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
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
import { normalizeAffiliateNetwork } from "@/lib/affiliate/network";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { assertSqlPaise, capRewardPaise, rewardSplitBigInt } from "@/lib/money";
import { recordReconciliationCase } from "@/lib/reconciliation-cases";
import { appendLedgerMutation } from "@/lib/reward-ledger";
import { settlementEvidenceHash } from "@/lib/settlement-evidence";
import { appendTransactionEvent } from "@/lib/transaction-events";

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
  inputNetwork: string,
  records: SettlementRecord[],
): Promise<SettlementBatchResult> {
  const db = await getDb();
  const network = normalizeAffiliateNetwork(inputNetwork);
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
    const evidenceHash = settlementEvidenceHash({
      network,
      settlementId: record.settlementId,
      externalOrderId: record.externalOrderId,
      externalComponentId: record.externalComponentId ?? "",
      amountPaise,
      settledAt,
    });

    await db.transaction(async (tx) => {
      await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
      // 1. Locate the merchant order and/or conversion component
      const order = (
        await tx
          .select()
          .from(merchantOrders)
          .where(and(eq(merchantOrders.network, network), eq(merchantOrders.externalOrderId, record.externalOrderId)))
      )[0];

      if (!order) {
        // Fail closed: record reconciliation case
        await recordReconciliationCase(
          {
            network,
            reason: "UNMATCHED_SETTLEMENT_ORDER",
            status: "unresolved",
            evidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
      }

      const click = (await tx.select().from(clicks).where(eq(clicks.id, order.clickId)))[0];
      if (!click || (click.maxCashbackPaise !== null && click.maxCashbackPaise <= 0n)) {
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "MISSING_CLICK_EVIDENCE",
            status: "unresolved",
            evidenceHash,
          },
          tx,
        );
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
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "UNMATCHED_SETTLEMENT_COMPONENT",
            status: "unresolved",
            externalOrderId: record.externalOrderId,
            evidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
      }
      if (!record.externalComponentId && components.length !== 1) {
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "AMBIGUOUS_SETTLEMENT_COMPONENT",
            status: "unresolved",
            externalOrderId: record.externalOrderId,
            evidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
      }

      const component = components[0];
      if (!component) {
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "UNMATCHED_SETTLEMENT_COMPONENT",
            status: "unresolved",
            externalOrderId: record.externalOrderId,
            evidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
      }

      const resolvedEvidenceHash = settlementEvidenceHash({
        network,
        settlementId: record.settlementId,
        externalOrderId: record.externalOrderId,
        externalComponentId: component.externalComponentId,
        amountPaise,
        settledAt,
      });

      // Record settlement evidence
      const existingEvidence = (
        await tx
          .select()
          .from(settlementEvidence)
          .where(and(eq(settlementEvidence.network, network), eq(settlementEvidence.settlementId, record.settlementId)))
      )[0];

      if (
        existingEvidence &&
        (existingEvidence.amountPaise !== amountPaise ||
          existingEvidence.settledAt.getTime() !== settledAt.getTime() ||
          existingEvidence.externalOrderId !== record.externalOrderId ||
          existingEvidence.externalComponentId !== component.externalComponentId ||
          existingEvidence.evidenceHash !== resolvedEvidenceHash)
      ) {
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "SETTLEMENT_ID_COLLISION",
            status: "unresolved",
            externalOrderId: record.externalOrderId,
            evidenceHash: resolvedEvidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
      }

      const settlementEvidenceId = existingEvidence?.id ?? randomUUID();
      if (!existingEvidence) {
        await tx.insert(settlementEvidence).values({
          id: settlementEvidenceId,
          network,
          settlementId: record.settlementId,
          externalOrderId: record.externalOrderId,
          externalComponentId: component.externalComponentId,
          evidenceHash: resolvedEvidenceHash,
          amountPaise,
          settledAt,
        });
      }
      await appendTransactionEvent(
        {
          eventKey: `settlement-evidence:${network}:${record.settlementId}`,
          aggregateType: "settlement_evidence",
          aggregateId: settlementEvidenceId,
          eventType: "SETTLEMENT_EVIDENCE_RECORDED",
          userId: order.userId,
          payload: {
            network,
            settlementId: record.settlementId,
            externalOrderId: record.externalOrderId,
            externalComponentId: component.externalComponentId,
            amountPaise: amountPaise.toString(),
            settledAt: settledAt.toISOString(),
          },
          occurredAt: settledAt,
        },
        tx,
      );

      if (component.status === "settled") {
        // The evidence identity was checked above before treating a repeated settlement as a no-op.
        return;
      }
      if (component.status === "rejected") {
        await recordReconciliationCase(
          {
            userId: order.userId,
            network,
            reason: "SETTLEMENT_FOR_REJECTED_COMPONENT",
            status: "unresolved",
            externalOrderId: record.externalOrderId,
            evidenceHash: resolvedEvidenceHash,
          },
          tx,
        );
        unresolvedCount += 1;
        return;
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
      if (pendingDelta !== 0n) {
        await appendLedgerMutation(
          {
            idempotencyKey: `${network}:${record.settlementId}:${component.id}:pending_settle`,
            userId: order.userId,
            kind: "PENDING_DELTA",
            referenceType: "settlement",
            referenceId: record.settlementId,
            pendingDeltaPaise: pendingDelta,
          },
          tx,
        );
      }

      // Apply redeemable delta
      if (settledDelta !== 0n) {
        await appendLedgerMutation(
          {
            idempotencyKey: `${network}:${record.settlementId}:${component.id}:redeemable_settle`,
            userId: order.userId,
            kind: "REDEEMABLE_DELTA",
            referenceType: "settlement",
            referenceId: record.settlementId,
            redeemableDeltaPaise: redeemableDelta,
            lifetimeDeltaPaise: settledDelta,
            debtDeltaPaise: debtDelta,
          },
          tx,
        );
      }

      await appendTransactionEvent(
        {
          eventKey: `settlement:${network}:${record.settlementId}:${component.id}`,
          aggregateType: "conversion_component",
          aggregateId: component.id,
          eventType: "SETTLEMENT_APPLIED",
          userId: order.userId,
          payload: {
            network,
            settlementId: record.settlementId,
            orderId: order.id,
            componentId: component.id,
            externalComponentId: component.externalComponentId,
            amountPaise: amountPaise.toString(),
            settledRewardPaise: settledRewardPaise.toString(),
            settledAt: record.settledAt,
            status: "settled",
          },
          occurredAt: settledAt,
        },
        tx,
      );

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
  const { reconciliationBatchSize } = getRuntimeConfig();
  const db = await getDb();
  return db
    .select()
    .from(reconciliationCases)
    .orderBy(desc(reconciliationCases.createdAt))
    .offset(0)
    .fetch(reconciliationBatchSize);
}
