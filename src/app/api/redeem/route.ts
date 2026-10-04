import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import {
  getDeliveredGiftCard,
  listUserRedemptions,
  type RedeemGiftCardInput,
  redeemGiftCard,
} from "@/lib/gift-card-service";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { listAvailableGiftCardInventory } from "@/lib/inventory-service";
import { parsePaise } from "@/lib/money";
import { parseJsonBody, readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

export async function GET(request: Request) {
  try {
    const principal = await requirePrincipal("authenticated");
    const redemptionId = new URL(request.url).searchParams.get("redemptionId");
    if (redemptionId) {
      const delivered = await getDeliveredGiftCard(principal, redemptionId);
      return Response.json(
        {
          redemptionId: delivered.redemptionId,
          issuer: delivered.issuer,
          denominationPaise: delivered.denominationPaise.toString(),
          code: delivered.code,
          pin: delivered.pin,
          deliveredAt: delivered.deliveredAt,
        },
        { headers: { "cache-control": "no-store" } },
      );
    }
    const available = await listAvailableGiftCardInventory();
    const history = await listUserRedemptions(principal);

    return Response.json(
      {
        available: available.map((a) => ({
          issuer: a.issuer,
          denominationPaise: a.denominationPaise.toString(),
          availableCount: a.available,
        })),
        redemptions: history.map((h) => ({
          id: h.id,
          amountPaise: h.amountPaise.toString(),
          status: h.status,
          requestedAt: h.requestedAt.toISOString(),
          updatedAt: h.updatedAt.toISOString(),
        })),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : message === "REDEMPTION_NOT_FOUND"
          ? 404
          : message.startsWith("INVALID_")
            ? 400
            : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const principal = await requirePrincipal("authenticated");
    assertSameOrigin(request);
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);
    const body = parseJsonBody<Record<string, unknown>>(raw);

    if (typeof body.issuer !== "string" || !body.issuer) {
      return Response.json({ error: "INVALID_ISSUER" }, { status: 400 });
    }

    const denominationPaise = parsePaise(body.denominationPaise, "INVALID_DENOMINATION");
    if (denominationPaise <= 0n) {
      return Response.json({ error: "INVALID_DENOMINATION" }, { status: 400 });
    }

    const input: RedeemGiftCardInput = {
      issuer: body.issuer,
      denominationPaise,
      idempotencyKey: request.headers.get("idempotency-key") ?? "",
    };

    const delivered = await redeemGiftCard(principal, input);

    return Response.json(
      {
        ok: true,
        redemptionId: delivered.redemptionId,
        issuer: delivered.issuer,
        denominationPaise: delivered.denominationPaise.toString(),
        code: delivered.code,
        pin: delivered.pin,
        deliveredAt: delivered.deliveredAt,
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "REDEMPTION_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : isSameOriginError(error)
          ? 403
          : message === "INSUFFICIENT_REDEEMABLE_BALANCE" ||
              message === "INVALID_REDEMPTION_RANGE" ||
              message === "UNSUPPORTED_REWARD_ISSUER" ||
              message === "INVALID_IDEMPOTENCY_KEY" ||
              message === "REDEMPTION_IDEMPOTENCY_COLLISION" ||
              message.startsWith("INVALID_")
            ? 400
            : message === "NO_INVENTORY_AVAILABLE"
              ? 404
              : message === "REDEMPTION_NOT_FOUND"
                ? 404
                : message === "REDEMPTION_IN_PROGRESS"
                  ? 409
                  : 500;

    return Response.json({ ok: false, error: sanitizeErrorMessage(error, "REDEMPTION_FAILED") }, { status });
  }
}
