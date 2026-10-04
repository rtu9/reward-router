import { describe, expect, it } from "vitest";
import { settlementEvidenceHash } from "@/lib/settlement-evidence";
import { replayBalanceProjection, replayRedemptionLifecycle } from "@/lib/transaction-events";

describe("transaction replay", () => {
  it("uses one canonical settlement identity across equivalent timestamp formats", () => {
    const base = {
      network: "impact",
      settlementId: "settlement-1",
      externalOrderId: "order-1",
      externalComponentId: "conversion-1:line-1",
      amountPaise: 7_500n,
    };
    expect(settlementEvidenceHash({ ...base, settledAt: new Date("2026-10-04T12:00:00.000Z") })).toBe(
      settlementEvidenceHash({ ...base, settledAt: new Date("2026-10-04T17:30:00.000+05:30") }),
    );
  });

  it("rebuilds the balance projection from append-only ledger deltas", () => {
    expect(
      replayBalanceProjection([
        { pendingDeltaPaise: 7_500n, lifetimeDeltaPaise: 0n },
        { pendingDeltaPaise: -7_500n, redeemableDeltaPaise: 7_500n, lifetimeDeltaPaise: 7_500n },
        { redeemableDeltaPaise: -7_500n, reservedDeltaPaise: 7_500n },
        { reservedDeltaPaise: -7_500n, redeemedDeltaPaise: 7_500n },
      ]),
    ).toEqual({
      pendingPaise: 0n,
      redeemablePaise: 0n,
      lifetimePaise: 7_500n,
      debtPaise: 0n,
      reservedPaise: 0n,
      redeemedPaise: 7_500n,
    });
  });

  it("rejects a replay that would produce an impossible negative projection", () => {
    expect(() => replayBalanceProjection([{ redeemableDeltaPaise: -1n }])).toThrow(
      "REPLAYED_BALANCE_WOULD_BE_NEGATIVE",
    );
  });

  it("rebuilds redemption state without card secrets", () => {
    expect(
      replayRedemptionLifecycle([
        {
          eventType: "REDEMPTION_RESERVED",
          aggregateId: "redemption-1",
          payload: JSON.stringify({ userId: "user-1", amountPaise: "7500", giftCardId: "card-1" }),
        },
        {
          eventType: "REDEMPTION_DELIVERED",
          aggregateId: "redemption-1",
          payload: JSON.stringify({ giftCardId: "card-1", code: "must-not-be-replayed" }),
        },
      ]),
    ).toEqual([
      {
        redemptionId: "redemption-1",
        userId: "user-1",
        amountPaise: 7_500n,
        status: "delivered",
        giftCardId: "card-1",
      },
    ]);
  });

  it("rejects lifecycle collisions", () => {
    expect(() =>
      replayRedemptionLifecycle([
        {
          eventType: "REDEMPTION_RESERVED",
          aggregateId: "redemption-1",
          payload: JSON.stringify({ userId: "user-1", amountPaise: "7500" }),
        },
        {
          eventType: "REDEMPTION_RESERVED",
          aggregateId: "redemption-1",
          payload: JSON.stringify({ userId: "user-1", amountPaise: "8000" }),
        },
      ]),
    ).toThrow("REPLAY_REDEMPTION_COLLISION");
  });
});
