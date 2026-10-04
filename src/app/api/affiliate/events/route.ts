import { normalizeAffiliateNetwork } from "@/lib/affiliate/network";
import { verifyAffiliateWebhook } from "@/lib/affiliate/webhook";
import { type AffiliateEventInput, ingestAffiliateEvent } from "@/lib/attribution-service";
import { getRuntimeConfig } from "@/lib/config/runtime";
import type { AffiliateStatus } from "@/lib/domain";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { parsePaise } from "@/lib/money";
import { parseJsonBody, readRequestBody } from "@/lib/request-body";

function requiredText(value: unknown, maxLength: number, code: string) {
  if (typeof value !== "string" || value.length === 0 || value.length > maxLength) throw new Error(code);
  return value;
}

function optionalText(value: unknown, maxLength: number, code: string) {
  if (value === undefined || value === null) return undefined;
  return requiredText(value, maxLength, code);
}

function validateInput(raw: unknown): AffiliateEventInput {
  if (!raw || typeof raw !== "object") throw new Error("INVALID_PAYLOAD");
  const data = raw as Record<string, unknown>;

  const eventId = requiredText(data.eventId, 200, "INVALID_EVENT_ID");
  if (typeof data.network !== "string" || !data.network) throw new Error("INVALID_NETWORK");
  const network = normalizeAffiliateNetwork(data.network);
  const trackingToken = requiredText(data.trackingToken, 128, "INVALID_TRACKING_TOKEN");
  const conversionId = requiredText(data.conversionId, 200, "INVALID_CONVERSION_ID");
  const merchantOrderId = requiredText(data.merchantOrderId, 200, "INVALID_MERCHANT_ORDER_ID");

  const validStatuses: AffiliateStatus[] = ["pending", "approved", "rejected", "settled"];
  if (!validStatuses.includes(data.status as AffiliateStatus)) {
    throw new Error("INVALID_STATUS");
  }
  const settlementReference = optionalText(data.settlementReference, 200, "INVALID_SETTLEMENT_REFERENCE");
  if (data.status === "settled" && !settlementReference) throw new Error("INVALID_SETTLEMENT_REFERENCE");

  const salePaise = parsePaise(data.salePaise);
  const commissionPaise = parsePaise(data.commissionPaise);

  const occurredAt = requiredText(data.occurredAt, 64, "INVALID_OCCURRED_AT");
  if (!Number.isFinite(Date.parse(occurredAt))) {
    throw new Error("INVALID_OCCURRED_AT");
  }
  const orderedAt = optionalText(data.orderedAt, 64, "INVALID_ORDERED_AT");
  if (orderedAt && !Number.isFinite(Date.parse(orderedAt))) throw new Error("INVALID_ORDERED_AT");
  const lineItemId = optionalText(data.lineItemId, 200, "INVALID_LINE_ITEM_ID");
  const storeId = optionalText(data.storeId, 64, "INVALID_STORE_ID");

  return {
    eventId,
    network,
    trackingToken,
    conversionId,
    merchantOrderId,
    lineItemId,
    storeId,
    status: data.status as AffiliateStatus,
    salePaise,
    commissionPaise,
    orderedAt,
    occurredAt,
    settlementReference,
  };
}

export async function POST(request: Request) {
  try {
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);

    const input = validateInput(parseJsonBody<unknown>(raw));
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
                : message === "REJECTED_COMPONENT_REOPEN" || message === "LATE_NONSETTLED_AFTER_SETTLEMENT"
                  ? 409
                  : message.endsWith("_COLLISION")
                    ? 409
                    : 503;

    return Response.json({ ok: false, error: sanitizeErrorMessage(error, "INGESTION_FAILED") }, { status });
  }
}
