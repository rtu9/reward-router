import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { balanceProjections, outboxMessages, rewardLedgerEntries } from "@/db/schema";
import { appendTransactionEvent, type SqlExecutor } from "@/lib/transaction-events";

export interface LedgerMutation {
  idempotencyKey: string;
  userId: string;
  kind: string;
  referenceType: string;
  referenceId: string;
  pendingDeltaPaise?: bigint;
  redeemableDeltaPaise?: bigint;
  lifetimeDeltaPaise?: bigint;
  debtDeltaPaise?: bigint;
  reservedDeltaPaise?: bigint;
  redeemedDeltaPaise?: bigint;
}
const deltas = (i: LedgerMutation) => ({
  pending: i.pendingDeltaPaise ?? 0n,
  redeemable: i.redeemableDeltaPaise ?? 0n,
  lifetime: i.lifetimeDeltaPaise ?? 0n,
  debt: i.debtDeltaPaise ?? 0n,
  reserved: i.reservedDeltaPaise ?? 0n,
  redeemed: i.redeemedDeltaPaise ?? 0n,
});

function assertLedgerEntryMatches(input: LedgerMutation, entry: typeof rewardLedgerEntries.$inferSelect) {
  const delta = deltas(input);
  if (
    entry.userId !== input.userId ||
    entry.kind !== input.kind ||
    entry.referenceType !== input.referenceType ||
    entry.referenceId !== input.referenceId ||
    entry.pendingDeltaPaise !== delta.pending ||
    entry.redeemableDeltaPaise !== delta.redeemable ||
    entry.lifetimeDeltaPaise !== delta.lifetime ||
    entry.debtDeltaPaise !== delta.debt ||
    entry.reservedDeltaPaise !== delta.reserved ||
    entry.redeemedDeltaPaise !== delta.redeemed
  ) {
    throw new Error("LEDGER_IDEMPOTENCY_COLLISION");
  }
}

function ledgerEventPayload(entry: {
  idempotencyKey: string;
  userId: string;
  kind: string;
  pendingDeltaPaise: bigint | null;
  redeemableDeltaPaise: bigint | null;
  lifetimeDeltaPaise: bigint | null;
  debtDeltaPaise: bigint | null;
  reservedDeltaPaise: bigint | null;
  redeemedDeltaPaise: bigint | null;
  referenceType: string;
  referenceId: string;
}) {
  return {
    idempotencyKey: entry.idempotencyKey,
    userId: entry.userId,
    kind: entry.kind,
    pendingDeltaPaise: (entry.pendingDeltaPaise ?? 0n).toString(),
    redeemableDeltaPaise: (entry.redeemableDeltaPaise ?? 0n).toString(),
    lifetimeDeltaPaise: (entry.lifetimeDeltaPaise ?? 0n).toString(),
    debtDeltaPaise: (entry.debtDeltaPaise ?? 0n).toString(),
    reservedDeltaPaise: (entry.reservedDeltaPaise ?? 0n).toString(),
    redeemedDeltaPaise: (entry.redeemedDeltaPaise ?? 0n).toString(),
    referenceType: entry.referenceType,
    referenceId: entry.referenceId,
  };
}

async function applyLedgerMutation(input: LedgerMutation, tx: SqlExecutor) {
  const delta = deltas(input);
  if (Object.values(delta).every((v) => v === 0n)) throw new Error("EMPTY_LEDGER_MUTATION");

  await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
  const duplicate = (
    await tx.select().from(rewardLedgerEntries).where(eq(rewardLedgerEntries.idempotencyKey, input.idempotencyKey))
  )[0];
  if (duplicate) {
    assertLedgerEntryMatches(input, duplicate);
    await appendTransactionEvent(
      {
        eventKey: `ledger:${duplicate.idempotencyKey}`,
        aggregateType: "reward_ledger",
        aggregateId: duplicate.id,
        eventType: "LEDGER_ENTRY_APPLIED",
        userId: duplicate.userId,
        payload: ledgerEventPayload(duplicate),
        occurredAt: duplicate.createdAt,
      },
      tx,
    );
    const balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId)))[0];
    if (!balance) throw new Error("BALANCE_NOT_FOUND");
    return { applied: false, entry: duplicate, balance };
  }
  const now = new Date();
  let current = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId)))[0];
  if (!current) {
    await tx.insert(balanceProjections).values({ userId: input.userId, updatedAt: now });
    current = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId)))[0];
  }
  if (!current) throw new Error("BALANCE_INITIALIZATION_FAILED");
  const next = {
    pendingPaise: current.pendingPaise + delta.pending,
    redeemablePaise: current.redeemablePaise + delta.redeemable,
    lifetimePaise: current.lifetimePaise + delta.lifetime,
    debtPaise: current.debtPaise + delta.debt,
    reservedPaise: current.reservedPaise + delta.reserved,
    redeemedPaise: current.redeemedPaise + delta.redeemed,
  };
  if (Object.values(next).some((v) => v < 0n)) throw new Error("LEDGER_PROJECTION_WOULD_BE_NEGATIVE");
  const entry = {
    id: randomUUID(),
    idempotencyKey: input.idempotencyKey,
    userId: input.userId,
    kind: input.kind,
    pendingDeltaPaise: delta.pending,
    redeemableDeltaPaise: delta.redeemable,
    lifetimeDeltaPaise: delta.lifetime,
    debtDeltaPaise: delta.debt,
    reservedDeltaPaise: delta.reserved,
    redeemedDeltaPaise: delta.redeemed,
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    createdAt: now,
  };
  await tx.insert(rewardLedgerEntries).values(entry);
  await appendTransactionEvent(
    {
      eventKey: `ledger:${entry.idempotencyKey}`,
      aggregateType: "reward_ledger",
      aggregateId: entry.id,
      eventType: "LEDGER_ENTRY_APPLIED",
      userId: entry.userId,
      payload: ledgerEventPayload(entry),
      occurredAt: now,
    },
    tx,
  );
  await tx
    .update(balanceProjections)
    .set({ ...next, version: current.version + 1, updatedAt: now })
    .where(eq(balanceProjections.userId, input.userId));
  await tx.insert(outboxMessages).values({
    id: randomUUID(),
    topic: "reward.ledger.applied",
    messageKey: input.idempotencyKey,
    payload: JSON.stringify({
      userId: input.userId,
      kind: input.kind,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
    }),
    status: "pending",
    availableAt: now,
    attempts: 0,
    createdAt: now,
  });
  const balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId)))[0];
  if (!balance) throw new Error("BALANCE_NOT_FOUND");
  return { applied: true, entry, balance };
}

export async function appendLedgerMutation(input: LedgerMutation, transaction?: SqlExecutor) {
  if (transaction) return applyLedgerMutation(input, transaction);

  const db = await getDb();
  try {
    return await db.transaction((tx) => applyLedgerMutation(input, tx));
  } catch (error) {
    const number =
      typeof error === "object" && error !== null && "number" in error
        ? Number((error as { number?: unknown }).number)
        : 0;
    if (number === 2601 || number === 2627) {
      const duplicate = (
        await db.select().from(rewardLedgerEntries).where(eq(rewardLedgerEntries.idempotencyKey, input.idempotencyKey))
      )[0];
      const balance = (
        await db.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId))
      )[0];
      if (duplicate && balance) {
        assertLedgerEntryMatches(input, duplicate);
        return { applied: false, entry: duplicate, balance };
      }
    }
    throw error;
  }
}
