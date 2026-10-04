import { createHash, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  affiliateEvents,
  attributionClaims,
  balanceProjections,
  clicks,
  conversionComponents,
  merchantOrders,
  outboxMessages,
  reconciliationCases,
  settlementEvidence,
} from "@/db/schema";
import type { AffiliateStatus } from "@/lib/domain";
import { assertSqlPaise, capRewardPaise, rewardSplitBigInt } from "@/lib/money";
import { appendLedgerMutation } from "@/lib/reward-ledger";

export interface AffiliateEventInput {
  eventId: string;
  network: string;
  trackingToken: string;
  conversionId: string;
  merchantOrderId: string;
  lineItemId?: string;
  storeId?: string;
  status: AffiliateStatus;
  salePaise: bigint | number;
  commissionPaise: bigint | number;
  orderedAt?: string;
  occurredAt: string;
  settlementReference?: string;
  rawPayload?: Record<string, unknown>;
}

export interface IngestionResult {
  status: "applied" | "replayed" | "reconciliation";
  reason?: string;
  userId?: string;
  orderId?: string;
  componentId?: string;
  pendingRewardPaise?: bigint;
  redeemableRewardPaise?: bigint;
}

function componentRewardPaise(component: {
  status: string;
  pendingRewardPaise: bigint;
  redeemableRewardPaise: bigint;
}) {
  return component.status === "pending" || component.status === "approved"
    ? component.pendingRewardPaise
    : component.status === "settled"
      ? component.redeemableRewardPaise
      : 0n;
}

export async function ingestAffiliateEvent(input: AffiliateEventInput): Promise<IngestionResult> {
  if (input.status === "settled" && !input.settlementReference) {
    throw new Error("MISSING_SETTLEMENT_REFERENCE");
  }
  assertSqlPaise(BigInt(input.salePaise));
  const commissionPaise = assertSqlPaise(BigInt(input.commissionPaise), "INVALID_COMMISSION");
  const db = await getDb();
  const eventPayload = {
    eventId: input.eventId,
    network: input.network,
    trackingToken: input.trackingToken,
    conversionId: input.conversionId,
    merchantOrderId: input.merchantOrderId,
    lineItemId: input.lineItemId ?? "order",
    status: input.status,
    salePaise: input.salePaise.toString(),
    commissionPaise: input.commissionPaise.toString(),
    orderedAt: input.orderedAt ?? null,
    occurredAt: input.occurredAt,
    settlementReference: input.settlementReference ?? null,
  };
  const payloadHash = createHash("sha256").update(JSON.stringify(eventPayload)).digest("hex");
  const now = new Date();
  const occurredAt = new Date(input.occurredAt);

  return db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));

    // 1. Validate Click
    const click = (await tx.select().from(clicks).where(eq(clicks.trackingToken, input.trackingToken)))[0];
    if (!click) {
      // Record unresolved case - unmatched click
      await tx.insert(reconciliationCases).values({
        id: randomUUID(),
        network: input.network,
        reason: "UNMATCHED_CLICK",
        status: "unresolved",
        evidenceHash: payloadHash,
        updatedAt: now,
      });
      throw new Error("UNMATCHED_CLICK");
    }

    if (click.network !== input.network) {
      await tx.insert(reconciliationCases).values({
        id: randomUUID(),
        userId: click.userId,
        network: input.network,
        reason: "NETWORK_MISMATCH",
        status: "unresolved",
        evidenceHash: payloadHash,
        updatedAt: now,
      });
      throw new Error("ATTRIBUTION_MISMATCH");
    }

    if (input.storeId && click.storeId !== input.storeId) {
      await tx.insert(reconciliationCases).values({
        id: randomUUID(),
        userId: click.userId,
        network: input.network,
        reason: "STORE_MISMATCH",
        status: "unresolved",
        evidenceHash: payloadHash,
        updatedAt: now,
      });
      throw new Error("ATTRIBUTION_MISMATCH");
    }

    // 2. Check Event Idempotency & Replay
    const existingEvent = (
      await tx
        .select()
        .from(affiliateEvents)
        .where(and(eq(affiliateEvents.network, input.network), eq(affiliateEvents.providerEventId, input.eventId)))
    )[0];

    if (existingEvent) {
      if (existingEvent.payloadHash === payloadHash) {
        // Exact replay - return current balance projection idempotently
        const currentBalance = (
          await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, click.userId))
        )[0];
        return {
          status: "replayed",
          userId: click.userId,
          pendingRewardPaise: currentBalance?.pendingPaise ?? 0n,
          redeemableRewardPaise: currentBalance?.redeemablePaise ?? 0n,
        };
      }
      // Payload collision - changed payload for same event ID
      await tx.insert(reconciliationCases).values({
        id: randomUUID(),
        userId: click.userId,
        network: input.network,
        reason: "EVENT_ID_COLLISION",
        status: "unresolved",
        evidenceHash: payloadHash,
        updatedAt: now,
      });
      throw new Error("EVENT_ID_COLLISION");
    }

    // 3. Ownership Guards
    const componentKey = `${input.conversionId}:${input.lineItemId ?? "order"}`;
    const existingClaim = (
      await tx
        .select()
        .from(attributionClaims)
        .where(
          and(
            eq(attributionClaims.network, input.network),
            eq(attributionClaims.externalOrderKey, input.merchantOrderId),
            eq(attributionClaims.componentKey, componentKey),
          ),
        )
    )[0];

    if (existingClaim && existingClaim.userId !== click.userId) {
      await tx.insert(reconciliationCases).values({
        id: randomUUID(),
        userId: click.userId,
        network: input.network,
        reason: "CONVERSION_ID_COLLISION",
        status: "unresolved",
        evidenceHash: payloadHash,
        updatedAt: now,
      });
      throw new Error("CONVERSION_ID_COLLISION");
    }

    if (!existingClaim) {
      await tx.insert(attributionClaims).values({
        id: randomUUID(),
        network: input.network,
        externalOrderKey: input.merchantOrderId,
        componentKey,
        clickId: click.id,
        userId: click.userId,
      });
    }

    // 4. Record Affiliate Event Evidence
    await tx.insert(affiliateEvents).values({
      id: randomUUID(),
      network: input.network,
      providerEventId: input.eventId,
      eventType: input.status,
      payloadHash,
      occurredAt,
      normalizedBody: JSON.stringify(eventPayload),
    });

    // 5. Upsert Merchant Order
    let order = (
      await tx
        .select()
        .from(merchantOrders)
        .where(
          and(eq(merchantOrders.network, input.network), eq(merchantOrders.externalOrderId, input.merchantOrderId)),
        )
    )[0];

    if (!order) {
      const orderId = randomUUID();
      await tx.insert(merchantOrders).values({
        id: orderId,
        network: input.network,
        externalOrderId: input.merchantOrderId,
        userId: click.userId,
        storeId: click.storeId,
        clickId: click.id,
        status: input.status,
        orderedAt: input.orderedAt ? new Date(input.orderedAt) : occurredAt,
        updatedAt: now,
      });
      order = (await tx.select().from(merchantOrders).where(eq(merchantOrders.id, orderId)))[0];
    } else {
      await tx
        .update(merchantOrders)
        .set({ status: input.status, updatedAt: now })
        .where(eq(merchantOrders.id, order.id));
    }

    if (!order) throw new Error("ORDER_CREATION_FAILED");

    // 6. Calculate Reward Split and Deltas
    const split = rewardSplitBigInt(commissionPaise, click.platformFeeBps);

    const existingComponent = (
      await tx
        .select()
        .from(conversionComponents)
        .where(
          and(
            eq(conversionComponents.network, input.network),
            eq(conversionComponents.externalComponentId, componentKey),
          ),
        )
    )[0];

    let userRewardPaise = split.userRewardPaise;
    if (click.maxCashbackPaise !== null) {
      const components = await tx
        .select({
          id: conversionComponents.id,
          status: conversionComponents.status,
          pendingRewardPaise: conversionComponents.pendingRewardPaise,
          redeemableRewardPaise: conversionComponents.redeemableRewardPaise,
        })
        .from(conversionComponents)
        .where(eq(conversionComponents.orderId, order.id));
      const rewardAlreadyAttributed = components
        .filter((component) => component.id !== existingComponent?.id)
        .reduce((total, component) => total + componentRewardPaise(component), 0n);
      const remainingCap = click.maxCashbackPaise - rewardAlreadyAttributed;
      userRewardPaise = remainingCap > 0n ? capRewardPaise(split.userRewardPaise, remainingCap) : 0n;
    }

    const oldPending =
      existingComponent && (existingComponent.status === "pending" || existingComponent.status === "approved")
        ? existingComponent.pendingRewardPaise
        : 0n;
    const oldSettled =
      existingComponent && existingComponent.status === "settled" ? existingComponent.redeemableRewardPaise : 0n;

    const nextPending = input.status === "pending" || input.status === "approved" ? userRewardPaise : 0n;
    const nextSettled = input.status === "settled" ? userRewardPaise : 0n;

    const pendingDelta = nextPending - oldPending;
    const settledDelta = nextSettled - oldSettled;

    // Upsert conversion component
    if (!existingComponent) {
      await tx.insert(conversionComponents).values({
        id: randomUUID(),
        orderId: order.id,
        network: input.network,
        externalComponentId: componentKey,
        status: input.status,
        pendingCommissionPaise: input.status === "pending" || input.status === "approved" ? commissionPaise : 0n,
        settledCommissionPaise: input.status === "settled" ? commissionPaise : 0n,
        pendingRewardPaise: nextPending,
        redeemableRewardPaise: nextSettled,
        updatedAt: now,
      });
    } else {
      await tx
        .update(conversionComponents)
        .set({
          status: input.status,
          pendingCommissionPaise:
            input.status === "pending" || input.status === "approved"
              ? commissionPaise
              : existingComponent.pendingCommissionPaise,
          settledCommissionPaise:
            input.status === "settled" ? commissionPaise : existingComponent.settledCommissionPaise,
          pendingRewardPaise: nextPending,
          redeemableRewardPaise: nextSettled,
          updatedAt: now,
        })
        .where(eq(conversionComponents.id, existingComponent.id));
    }

    // 7. Settlement Evidence (if settled)
    if (input.status === "settled" && input.settlementReference) {
      const existingSettlement = (
        await tx
          .select()
          .from(settlementEvidence)
          .where(
            and(
              eq(settlementEvidence.network, input.network),
              eq(settlementEvidence.settlementId, input.settlementReference),
            ),
          )
      )[0];
      if (
        existingSettlement &&
        (existingSettlement.evidenceHash !== payloadHash ||
          existingSettlement.amountPaise !== commissionPaise ||
          existingSettlement.settledAt.getTime() !== occurredAt.getTime())
      ) {
        throw new Error("SETTLEMENT_ID_COLLISION");
      }
      if (!existingSettlement) {
        await tx.insert(settlementEvidence).values({
          id: randomUUID(),
          network: input.network,
          settlementId: input.settlementReference,
          evidenceHash: payloadHash,
          amountPaise: commissionPaise,
          settledAt: occurredAt,
        });
      }
    }

    // 8. Apply Financial Ledger Mutations
    const eventKey = `${input.network}:${input.eventId}`;

    if (pendingDelta !== 0n) {
      await appendLedgerMutation({
        idempotencyKey: `${eventKey}:pending:PENDING_DELTA`,
        userId: click.userId,
        kind: "PENDING_DELTA",
        referenceType: "affiliate_event",
        referenceId: input.eventId,
        pendingDeltaPaise: pendingDelta,
      });
    }

    if (settledDelta !== 0n) {
      // Calculate debt payment or reversal debt
      let balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, click.userId)))[0];
      if (!balance) {
        await tx.insert(balanceProjections).values({ userId: click.userId, updatedAt: now });
        balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, click.userId)))[0];
      }
      const currentDebt = balance?.debtPaise ?? 0n;
      const currentRedeemable = balance?.redeemablePaise ?? 0n;

      let redeemableDelta = 0n;
      let debtDelta = 0n;

      if (settledDelta > 0n) {
        const debtPayment = currentDebt < settledDelta ? currentDebt : settledDelta;
        redeemableDelta = settledDelta - debtPayment;
        debtDelta = -debtPayment;
      } else {
        const reversal = -settledDelta;
        const fromRedeemable = currentRedeemable < reversal ? currentRedeemable : reversal;
        const fromDebt = reversal - fromRedeemable;
        redeemableDelta = -fromRedeemable;
        debtDelta = fromDebt;
      }

      await appendLedgerMutation({
        idempotencyKey: `${eventKey}:redeemable:REDEEMABLE_DELTA`,
        userId: click.userId,
        kind: "REDEEMABLE_DELTA",
        referenceType: "affiliate_event",
        referenceId: input.eventId,
        redeemableDeltaPaise: redeemableDelta,
        lifetimeDeltaPaise: settledDelta,
        debtDeltaPaise: debtDelta,
      });
    }

    // 9. Write Outbox Message
    await tx.insert(outboxMessages).values({
      id: randomUUID(),
      topic: "affiliate.conversion.ingested",
      messageKey: `${input.network}:${input.eventId}`,
      payload: JSON.stringify({
        network: input.network,
        eventId: input.eventId,
        userId: click.userId,
        storeId: click.storeId,
        orderId: order.id,
        status: input.status,
        commissionPaise: commissionPaise.toString(),
        userRewardPaise: userRewardPaise.toString(),
        occurredAt: input.occurredAt,
      }),
      status: "pending",
      availableAt: now,
      attempts: 0,
      createdAt: now,
    });

    const finalBalance = (
      await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, click.userId))
    )[0];

    return {
      status: "applied",
      userId: click.userId,
      orderId: order.id,
      componentId: componentKey,
      pendingRewardPaise: finalBalance?.pendingPaise ?? 0n,
      redeemableRewardPaise: finalBalance?.redeemablePaise ?? 0n,
    };
  });
}
