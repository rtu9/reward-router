function assertPaise(value: number, code: string) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(code);
}
export const MAX_SQL_BIGINT = 9_223_372_036_854_775_807n;

export function parsePaise(value: unknown, code = "INVALID_MONEY_AMOUNT") {
  if (typeof value !== "string" || !/^\d{1,19}$/.test(value)) throw new Error(code);
  const parsed = BigInt(value);
  if (parsed > MAX_SQL_BIGINT) throw new Error(code);
  return parsed;
}

export function assertSqlPaise(value: bigint, code = "INVALID_MONEY_AMOUNT") {
  if (value < 0n || value > MAX_SQL_BIGINT) throw new Error(code);
  return value;
}

export function rewardSplit(grossCommissionPaise: number, platformFeeBps: number) {
  assertPaise(grossCommissionPaise, "INVALID_COMMISSION");
  if (!Number.isInteger(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 10_000)
    throw new Error("INVALID_PLATFORM_FEE");
  const userRewardPaise = Math.floor((grossCommissionPaise * (10_000 - platformFeeBps)) / 10_000);
  return { grossCommissionPaise, userRewardPaise, platformFeePaise: grossCommissionPaise - userRewardPaise };
}

export function rewardSplitBigInt(grossCommissionPaise: bigint, platformFeeBps: number) {
  assertSqlPaise(grossCommissionPaise, "INVALID_COMMISSION");
  if (!Number.isInteger(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 10_000)
    throw new Error("INVALID_PLATFORM_FEE");
  const platformFeePaise = (grossCommissionPaise * BigInt(platformFeeBps)) / 10_000n;
  return {
    grossCommissionPaise,
    userRewardPaise: grossCommissionPaise - platformFeePaise,
    platformFeePaise,
  };
}

export function capRewardPaise(rewardPaise: bigint, maxCashbackPaise: bigint | null | undefined) {
  if (rewardPaise < 0n) throw new Error("INVALID_REWARD");
  if (maxCashbackPaise === null || maxCashbackPaise === undefined) return rewardPaise;
  if (maxCashbackPaise <= 0n) throw new Error("INVALID_MAX_CASHBACK");
  return rewardPaise > maxCashbackPaise ? maxCashbackPaise : rewardPaise;
}
export function assertPositivePaise(value: number, code = "INVALID_AMOUNT") {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(code);
}
export function formatInr(paise: number) {
  if (!Number.isSafeInteger(paise)) throw new Error("INVALID_MONEY_VALUE");
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
}

export function formatInrBigInt(paise: bigint) {
  const negative = paise < 0n;
  const absolute = negative ? -paise : paise;
  const rupees = absolute / 100n;
  const remainder = (absolute % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}₹${rupees.toLocaleString("en-IN")}.${remainder}`;
}
