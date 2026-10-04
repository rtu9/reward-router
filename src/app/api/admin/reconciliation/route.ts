import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { parsePaise } from "@/lib/money";
import { ingestSettlementBatch, listReconciliationCases, type SettlementRecord } from "@/lib/reconciliation-service";
import { readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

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

    const body = JSON.parse(raw) as { network?: unknown; records?: unknown[] };
    if (typeof body.network !== "string" || !body.network) {
      return Response.json({ error: "INVALID_NETWORK" }, { status: 400 });
    }
    if (!Array.isArray(body.records) || body.records.length === 0) {
      return Response.json({ error: "INVALID_RECORDS" }, { status: 400 });
    }

    const records: SettlementRecord[] = body.records.map((r) => {
      const rec = r as Record<string, unknown>;
      if (
        typeof rec.settlementId !== "string" ||
        !rec.settlementId ||
        typeof rec.externalOrderId !== "string" ||
        !rec.externalOrderId ||
        typeof rec.amountPaise !== "string" ||
        typeof rec.settledAt !== "string" ||
        !rec.settledAt
      ) {
        throw new Error("INVALID_SETTLEMENT_RECORD");
      }
      if (!Number.isFinite(Date.parse(rec.settledAt))) throw new Error("INVALID_SETTLED_AT");
      const amountPaise = parsePaise(rec.amountPaise, "INVALID_SETTLEMENT_AMOUNT");
      if (amountPaise <= 0n) throw new Error("INVALID_SETTLEMENT_AMOUNT");
      return {
        settlementId: rec.settlementId,
        externalOrderId: rec.externalOrderId,
        externalComponentId: rec.externalComponentId ? String(rec.externalComponentId) : undefined,
        amountPaise,
        settledAt: rec.settledAt,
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
