export type AffiliateStatus = "pending" | "approved" | "rejected" | "settled";
export interface ClickRecord {
  clickId: string;
  trackingToken: string;
  userId: string;
  storeId: string;
  network: string;
  platformFeeBps: number;
  maxCashbackPaise?: number;
  createdAt: string;
}
export interface AffiliateEvent {
  eventId: string;
  network: string;
  trackingToken: string;
  conversionId: string;
  merchantOrderId: string;
  lineItemId?: string;
  storeId: string;
  status: AffiliateStatus;
  salePaise: number;
  commissionPaise: number;
  orderedAt: string;
  occurredAt: string;
  settlementReference?: string;
}
export type RewardLedgerEntryKind =
  | "PENDING_DELTA"
  | "REDEEMABLE_DELTA"
  | "REDEMPTION_RESERVED"
  | "REDEMPTION_RELEASED"
  | "REDEMPTION_DELIVERED";
export interface RewardLedgerEntry {
  entryId: string;
  userId: string;
  kind: RewardLedgerEntryKind;
  amountPaise: number;
  sourceId: string;
  occurredAt: string;
}
export interface BalanceProjection {
  pendingPaise: number;
  redeemablePaise: number;
  reversalDebtPaise: number;
  reservedPaise: number;
  redeemedPaise: number;
  lifetimeEarnedPaise: number;
}
export interface RedemptionRequest {
  redemptionId: string;
  userId: string;
  amountPaise: number;
  requestedAt: string;
}
export interface RedemptionDelivery {
  redemptionId: string;
  issuerInventoryId: string;
  deliveredAt: string;
}
