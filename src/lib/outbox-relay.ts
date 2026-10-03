import { and, asc, eq, inArray, lt, lte, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { outboxMessages } from "@/db/schema";

export type OutboxRow = typeof outboxMessages.$inferSelect;

export interface LeaseOptions {
  batchSize?: number;
  lockOwner: string;
  leaseDurationSeconds?: number;
  topic?: string;
  now?: Date;
}

export interface RelayOptions {
  lockOwner: string;
  handler: (topic: string, messageKey: string, payload: unknown) => Promise<void>;
  batchSize?: number;
  leaseDurationSeconds?: number;
  topic?: string;
  maxAttempts?: number;
  backoffMultiplierSeconds?: number;
}

export interface RelayResult {
  processed: number;
  delivered: number;
  failed: number;
}

export async function leaseOutboxBatch(options: LeaseOptions): Promise<OutboxRow[]> {
  const db = await getDb();
  const batchSize = options.batchSize ?? 10;
  const leaseDurationSeconds = options.leaseDurationSeconds ?? 30;
  const now = options.now ?? new Date();
  const lockedUntil = new Date(now.getTime() + leaseDurationSeconds * 1000);

  return db.transaction(async (tx) => {
    // Select candidates eligible for lease
    const conditions = [
      lte(outboxMessages.availableAt, now),
      or(
        eq(outboxMessages.status, "pending"),
        and(eq(outboxMessages.status, "in_flight"), lt(outboxMessages.lockedUntil, now)),
      ),
    ];
    if (options.topic) {
      conditions.push(eq(outboxMessages.topic, options.topic));
    }

    const candidates = await tx
      .select({ id: outboxMessages.id })
      .from(outboxMessages)
      .where(and(...conditions))
      .orderBy(asc(outboxMessages.createdAt))
      .offset(0)
      .fetch(batchSize);

    if (candidates.length === 0) return [];

    const ids = candidates.map((c: { id: string }) => c.id);

    await tx
      .update(outboxMessages)
      .set({
        status: "in_flight",
        lockOwner: options.lockOwner,
        lockedUntil,
      })
      .where(inArray(outboxMessages.id, ids));

    return tx.select().from(outboxMessages).where(inArray(outboxMessages.id, ids));
  });
}

export async function processOutboxMessage(
  message: OutboxRow,
  handler: (topic: string, messageKey: string, payload: unknown) => Promise<void>,
  options: {
    maxAttempts?: number;
    backoffMultiplierSeconds?: number;
    now?: Date;
  } = {},
): Promise<boolean> {
  const db = await getDb();
  const maxAttempts = options.maxAttempts ?? 5;
  const backoffMultiplierSeconds = options.backoffMultiplierSeconds ?? 5;
  const now = options.now ?? new Date();

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(message.payload);
  } catch {
    parsedPayload = message.payload;
  }

  try {
    await handler(message.topic, message.messageKey, parsedPayload);

    // Marked delivered
    await db
      .update(outboxMessages)
      .set({
        status: "delivered",
        deliveredAt: now,
        lockedUntil: null,
        lockOwner: null,
      })
      .where(eq(outboxMessages.id, message.id));

    return true;
  } catch (error) {
    const attempts = message.attempts + 1;
    const isExhausted = attempts >= maxAttempts;
    const nextStatus = isExhausted ? "dead_letter" : "pending";
    const backoffSeconds = attempts * backoffMultiplierSeconds;
    const nextAvailableAt = new Date(now.getTime() + backoffSeconds * 1000);
    const errorMessage = error instanceof Error ? error.message : String(error);

    await db
      .update(outboxMessages)
      .set({
        status: nextStatus,
        attempts,
        lastError: errorMessage.slice(0, 2000),
        availableAt: isExhausted ? message.availableAt : nextAvailableAt,
        lockedUntil: null,
        lockOwner: null,
      })
      .where(eq(outboxMessages.id, message.id));

    return false;
  }
}

export async function pollAndRelayBatch(options: RelayOptions): Promise<RelayResult> {
  const leased = await leaseOutboxBatch({
    batchSize: options.batchSize,
    lockOwner: options.lockOwner,
    leaseDurationSeconds: options.leaseDurationSeconds,
    topic: options.topic,
  });

  let delivered = 0;
  let failed = 0;

  for (const message of leased) {
    const success = await processOutboxMessage(message, options.handler, {
      maxAttempts: options.maxAttempts,
      backoffMultiplierSeconds: options.backoffMultiplierSeconds,
    });
    if (success) delivered += 1;
    else failed += 1;
  }

  return {
    processed: leased.length,
    delivered,
    failed,
  };
}

export function createIdempotentConsumer(
  processedKeys: Set<string>,
  innerHandler: (topic: string, messageKey: string, payload: unknown) => Promise<void>,
) {
  return async (topic: string, messageKey: string, payload: unknown): Promise<boolean> => {
    const dedupeKey = `${topic}:${messageKey}`;
    if (processedKeys.has(dedupeKey)) {
      // Already processed, skip idempotently
      return false;
    }
    await innerHandler(topic, messageKey, payload);
    processedKeys.add(dedupeKey);
    return true;
  };
}
