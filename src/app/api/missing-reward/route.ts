import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { submitMissingRewardClaim } from "@/lib/missing-reward-service";
import { parsePaise } from "@/lib/money";
import { parseJsonBody, readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

export async function POST(request: Request) {
  try {
    const principal = await requirePrincipal("authenticated");
    assertSameOrigin(request);
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);
    const body = parseJsonBody<Record<string, unknown>>(raw);
    if (
      typeof body.storeSlug !== "string" ||
      typeof body.externalOrderId !== "string" ||
      typeof body.purchasedAt !== "string" ||
      typeof body.orderAmountPaise !== "string"
    ) {
      return Response.json({ error: "INVALID_MISSING_REWARD_CLAIM" }, { status: 400 });
    }

    const result = await submitMissingRewardClaim(principal, {
      storeSlug: body.storeSlug,
      externalOrderId: body.externalOrderId,
      purchasedAt: body.purchasedAt,
      orderAmountPaise: parsePaise(body.orderAmountPaise, "INVALID_ORDER_AMOUNT"),
    });
    return Response.json(
      {
        ok: true,
        status: result.status,
        caseId: result.caseId,
        message: "Your claim was recorded for provider review. No reward was credited.",
      },
      { status: result.status === "recorded" ? 201 : 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "MISSING_REWARD_CLAIM_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : isSameOriginError(error)
          ? 403
          : message === "STORE_NOT_FOUND"
            ? 404
            : message.startsWith("INVALID_")
              ? 400
              : 500;
    return Response.json({ ok: false, error: sanitizeErrorMessage(error, "MISSING_REWARD_CLAIM_FAILED") }, { status });
  }
}
