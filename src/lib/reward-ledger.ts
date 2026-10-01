import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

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

const MAX_TRANSACTION_RETRIES = 5;

function deltas(input: LedgerMutation) {
  return {
    pending: input.pendingDeltaPaise ?? 0n,
    redeemable: input.redeemableDeltaPaise ?? 0n,
    lifetime: input.lifetimeDeltaPaise ?? 0n,
    debt: input.debtDeltaPaise ?? 0n,
    reserved: input.reservedDeltaPaise ?? 0n,
    redeemed: input.redeemedDeltaPaise ?? 0n,
  };
}

export async function appendLedgerMutation(input: LedgerMutation) {
  const delta = deltas(input);
  if (Object.values(delta).every((value) => value === 0n)) throw new Error("EMPTY_LEDGER_MUTATION");

  for (let attempt = 0; attempt < MAX_TRANSACTION_RETRIES; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const duplicate = await tx.rewardLedgerEntry.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
          if (duplicate) {
            const balance = await tx.balanceProjection.findUniqueOrThrow({ where: { userId: input.userId } });
            return { applied: false, entry: duplicate, balance };
          }

          const current = await tx.balanceProjection.upsert({
            where: { userId: input.userId },
            create: { userId: input.userId },
            update: {},
          });
          const next = {
            pendingPaise: current.pendingPaise + delta.pending,
            redeemablePaise: current.redeemablePaise + delta.redeemable,
            lifetimePaise: current.lifetimePaise + delta.lifetime,
            debtPaise: current.debtPaise + delta.debt,
            reservedPaise: current.reservedPaise + delta.reserved,
            redeemedPaise: current.redeemedPaise + delta.redeemed,
          };
          if (Object.values(next).some((value) => value < 0n)) throw new Error("LEDGER_PROJECTION_WOULD_BE_NEGATIVE");

          const entry = await tx.rewardLedgerEntry.create({
            data: {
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
            },
          });
          const balance = await tx.balanceProjection.update({
            where: { userId: input.userId },
            data: {
              ...next,
              version: { increment: 1 },
            },
          });
          return { applied: true, entry, balance };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5_000, timeout: 10_000 },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt + 1 < MAX_TRANSACTION_RETRIES
      ) {
        continue;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const entry = await prisma.rewardLedgerEntry.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
        if (entry) {
          const balance = await prisma.balanceProjection.findUniqueOrThrow({ where: { userId: input.userId } });
          return { applied: false, entry, balance };
        }
      }
      throw error;
    }
  }
  throw new Error("LEDGER_TRANSACTION_RETRY_EXHAUSTED");
}
