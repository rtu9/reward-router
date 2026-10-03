import { requirePrincipal } from "@/lib/auth";
import { ingestSettlementBatch, listReconciliationCases, type SettlementRecord } from "@/lib/reconciliation-service";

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
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePrincipal("admin");
    const length = Number(request.headers.get("content-length") ?? "0");
    if (length > 256_000) return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 256_000) {
      return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    const body = JSON.parse(raw) as { network?: unknown; records?: unknown[] };
    if (typeof body.network !== "string" || !body.network) {
      return Response.json({ error: "INVALID_NETWORK" }, { status: 400 });
    }
    if (!Array.isArray(body.records) || body.records.length === 0) {
      return Response.json({ error: "INVALID_RECORDS" }, { status: 400 });
    }

    const records: SettlementRecord[] = body.records.map((r) => {
      const rec = r as Record<string, unknown>;
      return {
        settlementId: String(rec.settlementId ?? ""),
        externalOrderId: String(rec.externalOrderId ?? ""),
        externalComponentId: rec.externalComponentId ? String(rec.externalComponentId) : undefined,
        amountPaise: BigInt(String(rec.amountPaise ?? "0")),
        settledAt: String(rec.settledAt ?? new Date().toISOString()),
      };
    });

    const result = await ingestSettlementBatch(body.network, records);
    return Response.json({ ok: true, result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status = message === "AUTHENTICATION_REQUIRED" ? 401 : message === "AUTHORIZATION_REQUIRED" ? 403 : 500;
    return Response.json({ error: message }, { status });
  }
}
