import { type AffiliateEventInput, ingestAffiliateEvent } from "@/lib/attribution-service";
import type { AffiliateStatus } from "@/lib/domain";

function validateInput(raw: unknown): AffiliateEventInput {
  if (!raw || typeof raw !== "object") throw new Error("INVALID_PAYLOAD");
  const data = raw as Record<string, unknown>;

  if (typeof data.eventId !== "string" || !data.eventId) throw new Error("INVALID_EVENT_ID");
  if (typeof data.network !== "string" || !data.network) throw new Error("INVALID_NETWORK");
  if (typeof data.trackingToken !== "string" || !data.trackingToken) throw new Error("INVALID_TRACKING_TOKEN");
  if (typeof data.conversionId !== "string" || !data.conversionId) throw new Error("INVALID_CONVERSION_ID");
  if (typeof data.merchantOrderId !== "string" || !data.merchantOrderId) throw new Error("INVALID_MERCHANT_ORDER_ID");

  const validStatuses: AffiliateStatus[] = ["pending", "approved", "rejected", "settled"];
  if (!validStatuses.includes(data.status as AffiliateStatus)) {
    throw new Error("INVALID_STATUS");
  }

  const salePaise = BigInt(String(data.salePaise ?? "0"));
  const commissionPaise = BigInt(String(data.commissionPaise ?? "0"));
  if (salePaise < 0n || commissionPaise < 0n) throw new Error("INVALID_MONEY_AMOUNT");

  if (typeof data.occurredAt !== "string" || !Number.isFinite(Date.parse(data.occurredAt))) {
    throw new Error("INVALID_OCCURRED_AT");
  }

  return {
    eventId: data.eventId,
    network: data.network,
    trackingToken: data.trackingToken,
    conversionId: data.conversionId,
    merchantOrderId: data.merchantOrderId,
    lineItemId: typeof data.lineItemId === "string" ? data.lineItemId : undefined,
    storeId: typeof data.storeId === "string" ? data.storeId : undefined,
    status: data.status as AffiliateStatus,
    salePaise,
    commissionPaise,
    orderedAt: typeof data.orderedAt === "string" ? data.orderedAt : undefined,
    occurredAt: data.occurredAt,
    settlementReference: typeof data.settlementReference === "string" ? data.settlementReference : undefined,
  };
}

export async function POST(request: Request) {
  try {
    const length = Number(request.headers.get("content-length") ?? "0");
    if (length > 64_000) return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 64_000) {
      return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    const input = validateInput(JSON.parse(raw));
    const result = await ingestAffiliateEvent(input);

    return Response.json(
      {
        ok: true,
        status: result.status,
        userId: result.userId,
        orderId: result.orderId,
        pendingRewardPaise: result.pendingRewardPaise?.toString(),
        redeemableRewardPaise: result.redeemableRewardPaise?.toString(),
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "INGESTION_FAILED";
    const status = message.startsWith("INVALID_")
      ? 400
      : message === "UNMATCHED_CLICK"
        ? 404
        : message.endsWith("_COLLISION")
          ? 409
          : 503;

    return Response.json({ ok: false, error: message }, { status });
  }
}
