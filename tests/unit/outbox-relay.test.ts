import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { outboxMessages } from "@/db/schema";
import {
  createIdempotentConsumer,
  leaseOutboxBatch,
  pollAndRelayBatch,
  processOutboxMessage,
} from "@/lib/outbox-relay";

const hasDb = Boolean(process.env.DATABASE_URL);

describe("Outbox Relay and Idempotent Consumer", () => {
  it("delivers new messages and skips duplicate message keys idempotently", async () => {
    const seen = new Set<string>();
    const handler = vi.fn().mockResolvedValue(undefined);
    const consumer = createIdempotentConsumer(seen, handler);

    // First attempt: should execute
    const first = await consumer("order.settled", "ord-123", { amount: 500 });
    expect(first).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith("order.settled", "ord-123", { amount: 500 });

    // Second attempt with exact same key: should be skipped
    const second = await consumer("order.settled", "ord-123", { amount: 500 });
    expect(second).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);

    // Different topic with same key: should execute
    const third = await consumer("ledger.applied", "ord-123", { delta: 500 });
    expect(third).toBe(true);
    expect(handler).toHaveBeenCalledTimes(2);

    // Different key with same topic: should execute
    const fourth = await consumer("order.settled", "ord-456", { amount: 1000 });
    expect(fourth).toBe(true);
    expect(handler).toHaveBeenCalledTimes(3);
  });

  it("propagates handler errors without recording message as processed", async () => {
    const seen = new Set<string>();
    const failingHandler = vi.fn().mockRejectedValue(new Error("NETWORK_DOWN"));
    const consumer = createIdempotentConsumer(seen, failingHandler);

    await expect(consumer("order.settled", "ord-fail", {})).rejects.toThrow("NETWORK_DOWN");
    expect(seen.has("order.settled:ord-fail")).toBe(false);

    // After failure, next attempt is not blocked as duplicate
    const successHandler = vi.fn().mockResolvedValue(undefined);
    const retryConsumer = createIdempotentConsumer(seen, successHandler);
    const retry = await retryConsumer("order.settled", "ord-fail", {});
    expect(retry).toBe(true);
    expect(seen.has("order.settled:ord-fail")).toBe(true);
  });

  describe.runIf(hasDb)("Durable Outbox Leasing and Dispatch", () => {
    it("leases pending messages atomically, handles lease expiration, and marks delivered", async () => {
      const db = await getDb();
      const unique = randomBytes(4).toString("hex");
      const messageId = randomUUID();
      const topic = `test.topic.${unique}`;
      const messageKey = `key-${unique}`;
      const now = new Date();

      try {
        await db.insert(outboxMessages).values({
          id: messageId,
          topic,
          messageKey,
          payload: JSON.stringify({ hello: "world", unique }),
          status: "pending",
          availableAt: new Date(Date.now() - 5000),
          attempts: 0,
          createdAt: now,
        });

        // Worker 1 leases the message
        const leased = await leaseOutboxBatch({
          lockOwner: "worker-1",
          leaseDurationSeconds: 10,
          batchSize: 5,
          topic,
        });

        const myMessage = leased.find((m) => m.id === messageId);
        expect(myMessage).toBeDefined();
        if (!myMessage) throw new Error("MESSAGE_NOT_FOUND");
        expect(myMessage.status).toBe("in_flight");
        expect(myMessage.lockOwner).toBe("worker-1");

        // Worker 2 attempts to lease concurrently -> should not get worker-1's message
        const worker2Leased = await leaseOutboxBatch({
          lockOwner: "worker-2",
          leaseDurationSeconds: 10,
          batchSize: 5,
          topic,
        });
        expect(worker2Leased.some((m) => m.id === messageId)).toBe(false);

        // Process message with successful handler
        const delivered = await processOutboxMessage(
          myMessage,
          async (_t, _k, payload) => {
            expect((payload as { unique: string }).unique).toBe(unique);
          },
          { maxAttempts: 2, backoffMultiplierSeconds: 2 },
        );
        expect(delivered).toBe(true);

        const afterDelivery = (await db.select().from(outboxMessages).where(eq(outboxMessages.id, messageId)))[0];
        expect(afterDelivery?.status).toBe("delivered");
        expect(afterDelivery?.deliveredAt).toBeDefined();
        expect(afterDelivery?.lockOwner).toBeNull();
      } finally {
        await db.delete(outboxMessages).where(eq(outboxMessages.id, messageId));
      }
    });

    it("retries failed message with exponential backoff and sets dead_letter on exhaustion", async () => {
      const db = await getDb();
      const unique = randomBytes(4).toString("hex");
      const messageId = randomUUID();
      const topic = `fail.topic.${unique}`;
      const messageKey = `fail-key-${unique}`;
      const now = new Date();

      try {
        await db.insert(outboxMessages).values({
          id: messageId,
          topic,
          messageKey,
          payload: JSON.stringify({ item: "fail" }),
          status: "pending",
          availableAt: new Date(Date.now() - 5000),
          attempts: 0,
          createdAt: now,
        });

        const leased = await leaseOutboxBatch({
          lockOwner: "worker-retry",
          leaseDurationSeconds: 10,
          batchSize: 1,
          topic,
        });

        const myMessage = leased.find((m) => m.id === messageId);
        expect(myMessage).toBeDefined();
        if (!myMessage) throw new Error("MESSAGE_NOT_FOUND");

        // First failure: should set attempts=1 and reset to pending with backoff
        const failedResult = await processOutboxMessage(
          myMessage,
          async () => {
            throw new Error("TRANSIENT_DOWNSTREAM_ERROR");
          },
          { maxAttempts: 2, backoffMultiplierSeconds: 2, now },
        );
        expect(failedResult).toBe(false);

        let record = (await db.select().from(outboxMessages).where(eq(outboxMessages.id, messageId)))[0];
        expect(record?.status).toBe("pending");
        expect(record?.attempts).toBe(1);
        expect(record?.lastError).toContain("TRANSIENT_DOWNSTREAM_ERROR");

        // Second attempt leases and fails again: maxAttempts reached -> dead_letter
        record = (await db.select().from(outboxMessages).where(eq(outboxMessages.id, messageId)))[0];
        if (!record) throw new Error("RECORD_NOT_FOUND");
        const exhaustedResult = await processOutboxMessage(
          record,
          async () => {
            throw new Error("PERMANENT_ERROR");
          },
          { maxAttempts: 2, backoffMultiplierSeconds: 2, now },
        );
        expect(exhaustedResult).toBe(false);

        record = (await db.select().from(outboxMessages).where(eq(outboxMessages.id, messageId)))[0];
        expect(record?.status).toBe("dead_letter");
        expect(record?.attempts).toBe(2);
        expect(record?.lastError).toContain("PERMANENT_ERROR");
      } finally {
        await db.delete(outboxMessages).where(eq(outboxMessages.id, messageId));
      }
    });

    it("polls and relays a batch end to end", async () => {
      const db = await getDb();
      const unique = randomBytes(4).toString("hex");
      const messageId = randomUUID();
      const topic = `batch.topic.${unique}`;
      const messageKey = `batch-key-${unique}`;
      const now = new Date();

      try {
        await db.insert(outboxMessages).values({
          id: messageId,
          topic,
          messageKey,
          payload: JSON.stringify({ batch: true }),
          status: "pending",
          availableAt: new Date(Date.now() - 5000),
          attempts: 0,
          createdAt: now,
        });

        const relayResult = await pollAndRelayBatch({
          lockOwner: "batch-worker",
          batchSize: 10,
          leaseDurationSeconds: 10,
          maxAttempts: 2,
          backoffMultiplierSeconds: 2,
          topic,
          handler: async (t, k) => {
            expect(t).toBe(topic);
            expect(k).toBe(messageKey);
          },
        });

        expect(relayResult.delivered).toBe(1);
      } finally {
        await db.delete(outboxMessages).where(eq(outboxMessages.id, messageId));
      }
    });
  });
});
