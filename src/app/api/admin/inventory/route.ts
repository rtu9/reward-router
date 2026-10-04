import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { type AddGiftCardItemInput, addGiftCardInventoryBatch, getInventorySummary } from "@/lib/gift-card-service";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

export async function GET() {
  try {
    await requirePrincipal("admin");
    const summary = await getInventorySummary();
    return Response.json(
      {
        inventory: summary.map((s) => ({
          issuer: s.issuer,
          denominationPaise: s.denominationPaise.toString(),
          status: s.status,
          count: s.count,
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

    const body = JSON.parse(raw) as { items?: unknown[] };
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return Response.json({ error: "INVALID_ITEMS" }, { status: 400 });
    }

    const items: AddGiftCardItemInput[] = body.items.map((i) => {
      const item = i as Record<string, unknown>;
      let denominationPaise: bigint;
      try {
        if (typeof item.denominationPaise !== "string" || !/^\d+$/.test(item.denominationPaise)) {
          throw new Error("INVALID_DENOMINATION");
        }
        denominationPaise = BigInt(item.denominationPaise);
      } catch {
        throw new Error("INVALID_DENOMINATION");
      }
      if (typeof item.issuer !== "string" || !item.issuer) throw new Error("INVALID_ISSUER");
      if (typeof item.code !== "string" || !item.code) throw new Error("EMPTY_GIFT_CARD_SECRET");
      return {
        issuer: item.issuer,
        denominationPaise,
        code: item.code,
        pin: item.pin ? String(item.pin) : undefined,
        expiresAt: item.expiresAt ? String(item.expiresAt) : undefined,
      };
    });

    const result = await addGiftCardInventoryBatch(items);
    return Response.json({ ok: true, addedCount: result.addedCount }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : message === "AUTHORIZATION_REQUIRED"
          ? 403
          : isSameOriginError(error)
            ? 403
            : message === "UNSUPPORTED_REWARD_ISSUER" || message.startsWith("INVALID_") || message.startsWith("EMPTY_")
              ? 400
              : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}
