import { requirePrincipal } from "@/lib/auth";
import { type AddGiftCardItemInput, addGiftCardInventoryBatch, getInventorySummary } from "@/lib/gift-card-service";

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
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePrincipal("admin");
    const length = Number(request.headers.get("content-length") ?? "0");
    if (length > 128_000) return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 128_000) {
      return Response.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 });
    }

    const body = JSON.parse(raw) as { items?: unknown[] };
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return Response.json({ error: "INVALID_ITEMS" }, { status: 400 });
    }

    const items: AddGiftCardItemInput[] = body.items.map((i) => {
      const item = i as Record<string, unknown>;
      return {
        issuer: String(item.issuer ?? ""),
        denominationPaise: BigInt(String(item.denominationPaise ?? "0")),
        code: String(item.code ?? ""),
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
          : message.startsWith("INVALID_") || message.startsWith("EMPTY_")
            ? 400
            : 500;
    return Response.json({ error: message }, { status });
  }
}
