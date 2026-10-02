import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { balanceProjections, outboxMessages, rewardLedgerEntries } from "@/db/schema";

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

export async function appendLedgerMutation(input: LedgerMutation) {
  const delta = deltas(input);
  if (Object.values(delta).every((v) => v === 0n)) throw new Error("EMPTY_LEDGER_MUTATION");
  const db = await getDb();
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
      const duplicate = (
        await tx.select().from(rewardLedgerEntries).where(eq(rewardLedgerEntries.idempotencyKey, input.idempotencyKey))
      )[0];
      if (duplicate) {
        const balance = (
          await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId))
        )[0];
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
      await tx
        .update(balanceProjections)
        .set({ ...next, version: current.version + 1, updatedAt: now })
        .where(eq(balanceProjections.userId, input.userId));
      await tx
        .insert(outboxMessages)
        .values({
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
      const balance = (
        await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, input.userId))
      )[0];
      if (!balance) throw new Error("BALANCE_NOT_FOUND");
      return { applied: true, entry, balance };
    });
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
      if (duplicate && balance) return { applied: false, entry: duplicate, balance };
    }
    throw error;
  }
}
