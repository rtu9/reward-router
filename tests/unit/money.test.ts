import { describe, expect, it } from "vitest";
import { MAX_SQL_BIGINT, parsePaise, rewardSplitBigInt } from "@/lib/money";

describe("financial amount boundaries", () => {
  it("keeps the platform allocation and user reward within actual commission", () => {
    const split = rewardSplitBigInt(12_345n, 750);

    expect(split.userRewardPaise + split.platformFeePaise).toBe(12_345n);
    expect(split.userRewardPaise).toBeLessThanOrEqual(split.grossCommissionPaise);
    expect(split.platformFeePaise).toBeLessThanOrEqual(split.grossCommissionPaise);
  });

  it("rejects paise values that cannot be stored in SQL bigint", () => {
    expect(parsePaise(MAX_SQL_BIGINT.toString())).toBe(MAX_SQL_BIGINT);
    expect(() => parsePaise((MAX_SQL_BIGINT + 1n).toString())).toThrow("INVALID_MONEY_AMOUNT");
    expect(() => parsePaise("1".repeat(20))).toThrow("INVALID_MONEY_AMOUNT");
  });
});
