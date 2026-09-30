function assertPaise(value: number, code: string) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(code);
}
export function rewardSplit(grossCommissionPaise: number, platformFeeBps: number) {
  assertPaise(grossCommissionPaise, "INVALID_COMMISSION");
  if (!Number.isInteger(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 10_000)
    throw new Error("INVALID_PLATFORM_FEE");
  const userRewardPaise = Math.floor((grossCommissionPaise * (10_000 - platformFeeBps)) / 10_000);
  return { grossCommissionPaise, userRewardPaise, platformFeePaise: grossCommissionPaise - userRewardPaise };
}
export function assertPositivePaise(value: number, code = "INVALID_AMOUNT") {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(code);
}
export function formatInr(paise: number) {
  if (!Number.isSafeInteger(paise)) throw new Error("INVALID_MONEY_VALUE");
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
}
