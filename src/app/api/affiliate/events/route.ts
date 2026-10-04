import { normalizeAffiliateNetwork } from "@/lib/affiliate/network";
import { verifyAffiliateWebhook } from "@/lib/affiliate/webhook";
import { type AffiliateEventInput, ingestAffiliateEvent } from "@/lib/attribution-service";
import { getRuntimeConfig } from "@/lib/config/runtime";
import type { AffiliateStatus } from "@/lib/domain";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { readRequestBody } from "@/lib/request-body";

function validateInput(raw: unknown): AffiliateEventInput {
  if (!raw || typeof raw !== "object") throw new Error("INVALID_PAYLOAD");
  const data = raw as Record<string, unknown>;

  if (typeof data.eventId !== "string" || !data.eventId) throw new Error("INVALID_EVENT_ID");
  if (typeof data.network !== "string" || !data.network) throw new Error("INVALID_NETWORK");
  const network = normalizeAffiliateNetwork(data.network);
  if (typeof data.trackingToken !== "string" || !data.trackingToken) throw new Error("INVALID_TRACKING_TOKEN");
  if (typeof data.conversionId !== "string" || !data.conversionId) throw new Error("INVALID_CONVERSION_ID");
  if (typeof data.merchantOrderId !== "string" || !data.merchantOrderId) throw new Error("INVALID_MERCHANT_ORDER_ID");

  const validStatuses: AffiliateStatus[] = ["pending", "approved", "rejected", "settled"];
  if (!validStatuses.includes(data.status as AffiliateStatus)) {
    throw new Error("INVALID_STATUS");
  }
  const settlementReference = typeof data.settlementReference === "string" ? data.settlementReference : undefined;
  if (data.status === "settled" && !settlementReference) throw new Error("INVALID_SETTLEMENT_REFERENCE");

  let salePaise: bigint;
  let commissionPaise: bigint;
  try {
    if (
      typeof data.salePaise !== "string" ||
      typeof data.commissionPaise !== "string" ||
      !/^\d+$/.test(data.salePaise) ||
      !/^\d+$/.test(data.commissionPaise)
    ) {
      throw new Error("INVALID_MONEY_AMOUNT");
    }
    salePaise = BigInt(data.salePaise);
    commissionPaise = BigInt(data.commissionPaise);
  } catch {
    throw new Error("INVALID_MONEY_AMOUNT");
  }
  if (salePaise < 0n || commissionPaise < 0n) throw new Error("INVALID_MONEY_AMOUNT");

  if (typeof data.occurredAt !== "string" || !Number.isFinite(Date.parse(data.occurredAt))) {
    throw new Error("INVALID_OCCURRED_AT");
  }

  return {
    eventId: data.eventId,
    network,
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
    settlementReference,
  };
}

export async function POST(request: Request) {
  try {
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);

    const input = validateInput(JSON.parse(raw));
    verifyAffiliateWebhook(request, raw, input.network);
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
    const status =
      message === "INVALID_AFFILIATE_SIGNATURE" ||
      message === "INVALID_AFFILIATE_TIMESTAMP" ||
      message === "STALE_AFFILIATE_WEBHOOK"
        ? 401
        : message === "MISSING_SETTLEMENT_REFERENCE"
          ? 400
          : message.startsWith("MISSING_AFFILIATE_WEBHOOK_SECRET")
            ? 503
            : message.startsWith("INVALID_")
              ? 400
              : message === "UNMATCHED_CLICK"
                ? 404
                : message.endsWith("_COLLISION")
                  ? 409
                  : 503;

    return Response.json({ ok: false, error: sanitizeErrorMessage(error, "INGESTION_FAILED") }, { status });
  }
}
