import { describe, expect, it } from "vitest";
import type { AffiliateEvent, ClickRecord } from "@/lib/domain";
import { TrackingEngine } from "@/lib/tracking-engine";

function click(userId = "u1", trackingToken = "token1"): ClickRecord {
  return {
    clickId: `click-${userId}`,
    trackingToken,
    userId,
    storeId: "store1",
    network: "network1",
    platformFeeBps: 0,
    createdAt: "2026-09-29T00:00:00.000Z",
  };
}
function event(overrides: Partial<AffiliateEvent> = {}): AffiliateEvent {
  const result: AffiliateEvent = {
    eventId: "evt1",
    network: "network1",
    trackingToken: "token1",
    conversionId: "conv1",
    merchantOrderId: "order1",
    storeId: "store1",
    status: "pending",
    salePaise: 100_000,
    commissionPaise: 10_000,
    orderedAt: "2026-09-29T00:00:00.000Z",
    occurredAt: "2026-09-29T00:01:00.000Z",
    ...overrides,
  };
  return result.status === "settled" && !("settlementReference" in overrides) && !result.settlementReference
    ? { ...result, settlementReference: `settlement-${result.eventId}` }
    : result;
}

describe("TrackingEngine", () => {
  it("moves exact reward from pending to redeemable only on settlement", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    expect(engine.ingest(event())).toMatchObject({ pendingPaise: 10_000, redeemablePaise: 0 });
    expect(engine.ingest(event({ eventId: "evt2", status: "settled" }))).toMatchObject({
      pendingPaise: 0,
      redeemablePaise: 10_000,
      lifetimeEarnedPaise: 10_000,
    });
  });
  it("replaces a pending estimate with the lower actual settled commission", () => {
    const engine = new TrackingEngine();
    engine.addClick({ ...click(), platformFeeBps: 1000 });

    expect(engine.ingest(event({ commissionPaise: 10_000 }))).toMatchObject({ pendingPaise: 9_000 });
    expect(engine.ingest(event({ eventId: "evt2", status: "settled", commissionPaise: 6_000 }))).toMatchObject({
      pendingPaise: 0,
      redeemablePaise: 5_400,
      lifetimeEarnedPaise: 5_400,
    });
  });
  it("is idempotent for exact event replay and rejects changed replay", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    engine.ingest(event());
    expect(engine.ingest(event()).pendingPaise).toBe(10_000);
    expect(engine.ledger("u1")).toHaveLength(1);
    expect(() => engine.ingest(event({ commissionPaise: 20_000 }))).toThrow("EVENT_ID_COLLISION");
  });
  it("requires settlement evidence before moving a reward to redeemable", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    expect(() => engine.ingest(event({ status: "settled", settlementReference: undefined }))).toThrow(
      "MISSING_SETTLEMENT_REFERENCE",
    );
  });
  it("prevents cross-user order and conversion ownership collisions", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    engine.addClick(click("u2", "token2"));
    engine.ingest(event());
    expect(() => engine.ingest(event({ eventId: "evt2", trackingToken: "token2", conversionId: "conv2" }))).toThrow(
      "ORDER_ID_COLLISION",
    );
    expect(() => engine.ingest(event({ eventId: "evt3", trackingToken: "token2", merchantOrderId: "order2" }))).toThrow(
      "CONVERSION_ID_COLLISION",
    );
  });
  it("applies configured platform fee and commission revisions", () => {
    const engine = new TrackingEngine();
    engine.addClick({ ...click(), platformFeeBps: 1000 });
    expect(engine.ingest(event({ status: "settled" })).redeemablePaise).toBe(9_000);
    expect(engine.ingest(event({ eventId: "evt2", status: "settled", commissionPaise: 6_000 }))).toMatchObject({
      redeemablePaise: 5_400,
      lifetimeEarnedPaise: 5_400,
    });
  });
  it("caps the reward using the limit captured on the tracked click", () => {
    const engine = new TrackingEngine();
    engine.addClick({ ...click(), maxCashbackPaise: 7_500 });
    expect(engine.ingest(event({ status: "settled" }))).toMatchObject({
      pendingPaise: 0,
      redeemablePaise: 7_500,
      lifetimeEarnedPaise: 7_500,
    });
    expect(() => engine.addClick({ ...click("u2", "token2"), maxCashbackPaise: 0 })).toThrow("INVALID_MAX_CASHBACK");
  });
  it("applies the cap across multiple conversion components in one order", () => {
    const engine = new TrackingEngine();
    engine.addClick({ ...click(), maxCashbackPaise: 7_500 });
    expect(engine.ingest(event({ commissionPaise: 6_000 }))).toMatchObject({ pendingPaise: 6_000 });
    expect(
      engine.ingest(
        event({
          eventId: "evt2",
          conversionId: "conv1",
          lineItemId: "line2",
          commissionPaise: 6_000,
        }),
      ),
    ).toMatchObject({ pendingPaise: 7_500 });
  });
  it("reserves, releases and delivers without overspending or inventory reuse", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    engine.ingest(event({ status: "settled", commissionPaise: 20_000 }));
    engine.requestRedemption({
      redemptionId: "red1",
      userId: "u1",
      amountPaise: 5_000,
      requestedAt: "2026-10-02T00:00:00Z",
    });
    expect(() =>
      engine.requestRedemption({
        redemptionId: "red2",
        userId: "u1",
        amountPaise: 20_000,
        requestedAt: "2026-10-02T00:01:00Z",
      }),
    ).toThrow("INSUFFICIENT_REDEEMABLE_BALANCE");
    engine.releaseRedemption("red1", "2026-10-02T00:02:00Z");
    expect(() =>
      engine.requestRedemption({
        redemptionId: "red1",
        userId: "u1",
        amountPaise: 5_000,
        requestedAt: "2026-10-02T00:03:00Z",
      }),
    ).toThrow("REDEMPTION_ID_COLLISION");
    engine.requestRedemption({
      redemptionId: "red3",
      userId: "u1",
      amountPaise: 5_000,
      requestedAt: "2026-10-02T00:04:00Z",
    });
    engine.deliverRedemption({
      redemptionId: "red3",
      issuerInventoryId: "issuer1",
      deliveredAt: "2026-10-02T00:05:00Z",
    });
    engine.requestRedemption({
      redemptionId: "red4",
      userId: "u1",
      amountPaise: 5_000,
      requestedAt: "2026-10-02T00:06:00Z",
    });
    expect(() =>
      engine.deliverRedemption({
        redemptionId: "red4",
        issuerInventoryId: "issuer1",
        deliveredAt: "2026-10-02T00:07:00Z",
      }),
    ).toThrow("ISSUER_INVENTORY_REUSED");
  });
  it("records post-redemption reversals as debt and offsets future settlement", () => {
    const engine = new TrackingEngine();
    engine.addClick(click());
    engine.ingest(event({ status: "settled" }));
    engine.requestRedemption({
      redemptionId: "red",
      userId: "u1",
      amountPaise: 8_000,
      requestedAt: "2026-10-02T00:00:00Z",
    });
    engine.deliverRedemption({ redemptionId: "red", issuerInventoryId: "issuer", deliveredAt: "2026-10-02T00:01:00Z" });
    expect(engine.ingest(event({ eventId: "evt2", status: "settled", commissionPaise: 6_000 }))).toMatchObject({
      redeemablePaise: 0,
      reversalDebtPaise: 2_000,
    });
    expect(
      engine.ingest(
        event({
          eventId: "evt3",
          conversionId: "conv2",
          merchantOrderId: "order2",
          status: "settled",
          commissionPaise: 5_000,
        }),
      ),
    ).toMatchObject({ redeemablePaise: 3_000, reversalDebtPaise: 0 });
  });
});
