import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { transactionEvents } from "@/db/schema";

export type TransactionEventValue = string | number | boolean | null;
export type TransactionEventPayload = Record<string, TransactionEventValue>;

export interface AppendTransactionEventInput {
  eventKey: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  userId?: string;
  payload: TransactionEventPayload;
  occurredAt: Date;
}

export type SqlExecutor = Omit<Awaited<ReturnType<typeof getDb>>, "$client">;

function serializePayload(payload: TransactionEventPayload) {
  try {
    const serialized = JSON.stringify(payload);
    if (!serialized) throw new Error("EMPTY_TRANSACTION_EVENT_PAYLOAD");
    return serialized;
  } catch {
    throw new Error("INVALID_TRANSACTION_EVENT_PAYLOAD");
  }
}

function payloadHash(payload: string) {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

function assertEventInput(input: AppendTransactionEventInput, serializedPayload: string) {
  if (!input.eventKey || input.eventKey.length > 400) throw new Error("INVALID_TRANSACTION_EVENT_KEY");
  if (!input.aggregateType || input.aggregateType.length > 48) throw new Error("INVALID_TRANSACTION_AGGREGATE");
  if (!input.aggregateId || input.aggregateId.length > 128) throw new Error("INVALID_TRANSACTION_AGGREGATE_ID");
  if (!input.eventType || input.eventType.length > 64) throw new Error("INVALID_TRANSACTION_EVENT_TYPE");
  if (!Number.isFinite(input.occurredAt.getTime())) throw new Error("INVALID_TRANSACTION_EVENT_TIME");
  if (serializedPayload.length > 2_000_000) throw new Error("TRANSACTION_EVENT_PAYLOAD_TOO_LARGE");
}

function assertExistingEventMatches(
  existing: typeof transactionEvents.$inferSelect,
  input: AppendTransactionEventInput,
  hash: string,
) {
  if (
    existing.aggregateType !== input.aggregateType ||
    existing.aggregateId !== input.aggregateId ||
    existing.eventType !== input.eventType ||
    existing.userId !== (input.userId ?? null) ||
    existing.payloadHash !== hash ||
    existing.occurredAt.getTime() !== input.occurredAt.getTime()
  ) {
    throw new Error("TRANSACTION_EVENT_COLLISION");
  }
}

async function appendTransactionEventInExecutor(input: AppendTransactionEventInput, executor: SqlExecutor) {
  const serializedPayload = serializePayload(input.payload);
  assertEventInput(input, serializedPayload);
  const hash = payloadHash(serializedPayload);
  const existing = (
    await executor.select().from(transactionEvents).where(eq(transactionEvents.eventKey, input.eventKey))
  )[0];
  if (existing) {
    assertExistingEventMatches(existing, input, hash);
    return { appended: false, event: existing };
  }

  const event = {
    id: randomUUID(),
    eventKey: input.eventKey,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    eventType: input.eventType,
    userId: input.userId ?? null,
    payloadHash: hash,
    payload: serializedPayload,
    occurredAt: input.occurredAt,
    createdAt: new Date(),
  };
  await executor.insert(transactionEvents).values(event);
  return { appended: true, event };
}

export async function appendTransactionEvent(input: AppendTransactionEventInput, transaction?: SqlExecutor) {
  if (transaction) return appendTransactionEventInExecutor(input, transaction);

  const db = await getDb();
  try {
    return await db.transaction((tx) => appendTransactionEventInExecutor(input, tx));
  } catch (error) {
    const number =
      typeof error === "object" && error !== null && "number" in error
        ? Number((error as { number?: unknown }).number)
        : 0;
    if (number === 2601 || number === 2627) {
      const serializedPayload = serializePayload(input.payload);
      assertEventInput(input, serializedPayload);
      const existing = (
        await db.select().from(transactionEvents).where(eq(transactionEvents.eventKey, input.eventKey))
      )[0];
      if (existing) {
        assertExistingEventMatches(existing, input, payloadHash(serializedPayload));
        return { appended: false, event: existing };
      }
    }
    throw error;
  }
}

export interface ReplayBalanceEntry {
  pendingDeltaPaise?: bigint | null;
  redeemableDeltaPaise?: bigint | null;
  lifetimeDeltaPaise?: bigint | null;
  debtDeltaPaise?: bigint | null;
  reservedDeltaPaise?: bigint | null;
  redeemedDeltaPaise?: bigint | null;
}

export interface ReplayBalance {
  pendingPaise: bigint;
  redeemablePaise: bigint;
  lifetimePaise: bigint;
  debtPaise: bigint;
  reservedPaise: bigint;
  redeemedPaise: bigint;
}

export function replayBalanceProjection(entries: readonly ReplayBalanceEntry[]): ReplayBalance {
  const balance: ReplayBalance = {
    pendingPaise: 0n,
    redeemablePaise: 0n,
    lifetimePaise: 0n,
    debtPaise: 0n,
    reservedPaise: 0n,
    redeemedPaise: 0n,
  };

  for (const entry of entries) {
    balance.pendingPaise += entry.pendingDeltaPaise ?? 0n;
    balance.redeemablePaise += entry.redeemableDeltaPaise ?? 0n;
    balance.lifetimePaise += entry.lifetimeDeltaPaise ?? 0n;
    balance.debtPaise += entry.debtDeltaPaise ?? 0n;
    balance.reservedPaise += entry.reservedDeltaPaise ?? 0n;
    balance.redeemedPaise += entry.redeemedDeltaPaise ?? 0n;
    if (Object.values(balance).some((value) => value < 0n)) throw new Error("REPLAYED_BALANCE_WOULD_BE_NEGATIVE");
  }

  return balance;
}

export interface RedemptionReplayEvent {
  eventType: string;
  aggregateId: string;
  payload: string;
}

export interface ReplayedRedemption {
  redemptionId: string;
  userId: string;
  amountPaise: bigint;
  status: "reserved" | "released" | "delivered";
  giftCardId?: string;
}

export function replayRedemptionLifecycle(events: readonly RedemptionReplayEvent[]): ReplayedRedemption[] {
  const redemptions = new Map<string, ReplayedRedemption>();
  for (const event of events) {
    if (!event.aggregateId) throw new Error("INVALID_REPLAY_REDEMPTION_ID");
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(event.payload) as Record<string, unknown>;
    } catch {
      throw new Error("INVALID_REPLAY_EVENT_PAYLOAD");
    }

    if (event.eventType === "REDEMPTION_RESERVED") {
      if (redemptions.has(event.aggregateId)) throw new Error("REPLAY_REDEMPTION_COLLISION");
      const userId = typeof payload.userId === "string" ? payload.userId : "";
      let amountPaise = 0n;
      try {
        amountPaise = typeof payload.amountPaise === "string" ? BigInt(payload.amountPaise) : 0n;
      } catch {
        throw new Error("INVALID_REPLAY_REDEMPTION");
      }
      if (!userId || amountPaise <= 0n) throw new Error("INVALID_REPLAY_REDEMPTION");
      redemptions.set(event.aggregateId, {
        redemptionId: event.aggregateId,
        userId,
        amountPaise,
        status: "reserved",
      });
      continue;
    }

    const redemption = redemptions.get(event.aggregateId);
    if (!redemption) throw new Error("REPLAY_REDEMPTION_NOT_FOUND");
    if (event.eventType === "REDEMPTION_RELEASED") {
      if (redemption.status !== "reserved") throw new Error("REPLAY_REDEMPTION_STATE_COLLISION");
      redemption.status = "released";
    } else if (event.eventType === "REDEMPTION_DELIVERED") {
      if (redemption.status !== "reserved") throw new Error("REPLAY_REDEMPTION_STATE_COLLISION");
      const giftCardId = typeof payload.giftCardId === "string" ? payload.giftCardId : "";
      if (!giftCardId) throw new Error("INVALID_REPLAY_GIFT_CARD_ID");
      redemption.status = "delivered";
      redemption.giftCardId = giftCardId;
    }
  }
  return [...redemptions.values()].map((redemption) => ({ ...redemption }));
}
