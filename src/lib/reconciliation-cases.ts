import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { reconciliationCases } from "@/db/schema";
import { appendTransactionEvent, type SqlExecutor } from "@/lib/transaction-events";

export interface ReconciliationCaseInput {
  userId?: string;
  storeId?: string;
  network: string;
  reason: string;
  status: string;
  externalOrderId?: string;
  requestedAmountPaise?: bigint;
  occurredAt?: Date;
  evidenceHash?: string;
  evidencePayload?: string;
}

export async function recordReconciliationCase(input: ReconciliationCaseInput, tx: SqlExecutor) {
  const id = randomUUID();
  const now = new Date();
  const eventKey = `reconciliation:${input.network}:${input.reason}:${input.evidenceHash ?? id}:${input.userId ?? "anonymous"}`;
  const event = await appendTransactionEvent(
    {
      eventKey,
      aggregateType: "reconciliation_case",
      aggregateId: id,
      eventType: "RECONCILIATION_CASE_OPENED",
      userId: input.userId,
      payload: {
        caseId: id,
        network: input.network,
        reason: input.reason,
        status: input.status,
        externalOrderId: input.externalOrderId ?? null,
        requestedAmountPaise: input.requestedAmountPaise?.toString() ?? null,
        occurredAt: input.occurredAt?.toISOString() ?? null,
        evidenceHash: input.evidenceHash ?? null,
      },
      occurredAt: input.occurredAt ?? now,
    },
    tx,
  );

  if (!event.appended) {
    const existing = (
      await tx.select().from(reconciliationCases).where(eq(reconciliationCases.id, event.event.aggregateId))
    )[0];
    if (!existing) throw new Error("RECONCILIATION_CASE_PROJECTION_MISSING");
    return { created: false, case: existing };
  }

  await tx.insert(reconciliationCases).values({
    id,
    userId: input.userId,
    storeId: input.storeId,
    network: input.network,
    reason: input.reason,
    status: input.status,
    externalOrderId: input.externalOrderId,
    requestedAmountPaise: input.requestedAmountPaise,
    occurredAt: input.occurredAt,
    evidenceHash: input.evidenceHash,
    evidencePayload: input.evidencePayload,
    updatedAt: now,
  });

  const created = (await tx.select().from(reconciliationCases).where(eq(reconciliationCases.id, id)))[0];
  if (!created) throw new Error("RECONCILIATION_CASE_PROJECTION_MISSING");
  return { created: true, case: created };
}
