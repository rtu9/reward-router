import { requirePrincipal } from "@/lib/auth";
import { listUserRedemptions, type RedeemGiftCardInput, redeemGiftCard } from "@/lib/gift-card-service";
import { listAvailableGiftCardInventory } from "@/lib/inventory-service";

export async function GET() {
  try {
    const principal = await requirePrincipal("authenticated");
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
    const status = message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const principal = await requirePrincipal("authenticated");
    const raw = await request.text();
    const body = JSON.parse(raw) as Record<string, unknown>;

    if (typeof body.issuer !== "string" || !body.issuer) {
      return Response.json({ error: "INVALID_ISSUER" }, { status: 400 });
    }

    const denominationPaise = BigInt(String(body.denominationPaise ?? "0"));
    if (denominationPaise <= 0n) {
      return Response.json({ error: "INVALID_DENOMINATION" }, { status: 400 });
    }

    const input: RedeemGiftCardInput = {
      issuer: body.issuer,
      denominationPaise,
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
        : message === "INSUFFICIENT_REDEEMABLE_BALANCE" ||
            message === "INVALID_REDEMPTION_RANGE" ||
            message.startsWith("INVALID_")
          ? 400
          : message === "NO_INVENTORY_AVAILABLE"
            ? 404
            : 500;

    return Response.json({ ok: false, error: message }, { status });
  }
}
