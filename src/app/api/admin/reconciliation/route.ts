import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { parsePaise } from "@/lib/money";
import { ingestSettlementBatch, listReconciliationCases, type SettlementRecord } from "@/lib/reconciliation-service";
import { parseJsonBody, readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

function requiredText(value: unknown, maxLength: number, code: string) {
  if (typeof value !== "string" || value.length === 0 || value.length > maxLength) throw new Error(code);
  return value;
}

export async function GET() {
  try {
    await requirePrincipal("admin");
    const cases = await listReconciliationCases();
    return Response.json(
      {
        cases: cases.map((c) => ({
          id: c.id,
          userId: c.userId,
          network: c.network,
          reason: c.reason,
          status: c.status,
          storeId: c.storeId,
          externalOrderId: c.externalOrderId,
          requestedAmountPaise: c.requestedAmountPaise?.toString(),
          occurredAt: c.occurredAt?.toISOString(),
          evidenceHash: c.evidenceHash,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        })),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status = message === "AUTHENTICATION_REQUIRED" ? 401 : message === "AUTHORIZATION_REQUIRED" ? 403 : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePrincipal("admin");
    assertSameOrigin(request);
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);

    const body = parseJsonBody<{ network?: unknown; records?: unknown[] }>(raw);
    if (typeof body.network !== "string" || !body.network) {
      return Response.json({ error: "INVALID_NETWORK" }, { status: 400 });
    }
    if (!Array.isArray(body.records) || body.records.length === 0) {
      return Response.json({ error: "INVALID_RECORDS" }, { status: 400 });
    }

    const records: SettlementRecord[] = body.records.map((r) => {
      if (!r || typeof r !== "object") throw new Error("INVALID_SETTLEMENT_RECORD");
      const rec = r as Record<string, unknown>;
      const settlementId = requiredText(rec.settlementId, 200, "INVALID_SETTLEMENT_ID");
      const externalOrderId = requiredText(rec.externalOrderId, 200, "INVALID_EXTERNAL_ORDER_ID");
      const externalComponentId =
        rec.externalComponentId === undefined || rec.externalComponentId === null
          ? undefined
          : requiredText(rec.externalComponentId, 200, "INVALID_EXTERNAL_COMPONENT_ID");
      const settledAt = requiredText(rec.settledAt, 64, "INVALID_SETTLED_AT");
      if (!Number.isFinite(Date.parse(settledAt))) throw new Error("INVALID_SETTLED_AT");
      if (typeof rec.amountPaise !== "string") throw new Error("INVALID_SETTLEMENT_AMOUNT");
      const amountPaise = parsePaise(rec.amountPaise, "INVALID_SETTLEMENT_AMOUNT");
      if (amountPaise <= 0n) throw new Error("INVALID_SETTLEMENT_AMOUNT");
      return {
        settlementId,
        externalOrderId,
        externalComponentId,
        amountPaise,
        settledAt,
      };
    });

    const result = await ingestSettlementBatch(body.network, records);
    return Response.json({ ok: true, result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : message === "AUTHORIZATION_REQUIRED"
          ? 403
          : isSameOriginError(error)
            ? 403
            : message.startsWith("INVALID_")
              ? 400
              : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}
