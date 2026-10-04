import type {
  AffiliateEvent,
  BalanceProjection,
  ClickRecord,
  RedemptionDelivery,
  RedemptionRequest,
  RewardLedgerEntry,
} from "@/lib/domain";
import { assertPositivePaise, rewardSplit } from "@/lib/money";

interface ConversionState {
  status: AffiliateEvent["status"];
  rewardPaise: number;
  userId: string;
  merchantOrderId: string;
}
type RedemptionStatus = "reserved" | "released" | "delivered";
interface RedemptionState {
  userId: string;
  amountPaise: number;
  status: RedemptionStatus;
  issuerInventoryId?: string;
}
function emptyBalance(): BalanceProjection {
  return {
    pendingPaise: 0,
    redeemablePaise: 0,
    reversalDebtPaise: 0,
    reservedPaise: 0,
    redeemedPaise: 0,
    lifetimeEarnedPaise: 0,
  };
}
function pendingAmount(state: ConversionState | undefined) {
  return state && (state.status === "pending" || state.status === "approved") ? state.rewardPaise : 0;
}
function settledAmount(state: ConversionState | undefined) {
  return state?.status === "settled" ? state.rewardPaise : 0;
}
function eventFingerprint(event: AffiliateEvent) {
  return JSON.stringify([
    event.eventId,
    event.network,
    event.trackingToken,
    event.conversionId,
    event.merchantOrderId,
    event.lineItemId ?? null,
    event.storeId,
    event.status,
    event.salePaise,
    event.commissionPaise,
    event.orderedAt,
    event.occurredAt,
    event.settlementReference ?? null,
  ]);
}
function assertProjection(balance: BalanceProjection) {
  for (const value of Object.values(balance))
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("INVALID_BALANCE_PROJECTION");
}
export class TrackingEngine {
  private readonly clicks = new Map<string, ClickRecord>();
  private readonly eventFingerprints = new Map<string, string>();
  private readonly orderOwners = new Map<string, string>();
  private readonly conversionOwners = new Map<string, string>();
  private readonly components = new Map<string, ConversionState>();
  private readonly balances = new Map<string, BalanceProjection>();
  private readonly ledgerEntries: RewardLedgerEntry[] = [];
  private readonly ledgerSourceKeys = new Set<string>();
  private readonly redemptions = new Map<string, RedemptionState>();
  private readonly issuerInventoryOwners = new Map<string, string>();
  addClick(click: ClickRecord) {
    if (this.clicks.has(click.trackingToken)) throw new Error("TRACKING_TOKEN_COLLISION");
    if (!click.clickId || !click.trackingToken || !click.userId || !click.storeId || !click.network)
      throw new Error("INVALID_CLICK");
    rewardSplit(0, click.platformFeeBps);
    if (
      click.maxCashbackPaise !== undefined &&
      (!Number.isSafeInteger(click.maxCashbackPaise) || click.maxCashbackPaise <= 0)
    ) {
      throw new Error("INVALID_MAX_CASHBACK");
    }
    this.clicks.set(click.trackingToken, structuredClone(click));
  }
  ingest(event: AffiliateEvent) {
    const click = this.clicks.get(event.trackingToken);
    if (!click) throw new Error("UNMATCHED_CLICK");
    if (click.network !== event.network || click.storeId !== event.storeId) throw new Error("ATTRIBUTION_MISMATCH");
    if (!event.eventId || !event.conversionId || !event.merchantOrderId) throw new Error("INVALID_AFFILIATE_EVENT");
    if (event.status === "settled" && !event.settlementReference) throw new Error("MISSING_SETTLEMENT_REFERENCE");
    const eventKey = `${event.network}:${event.eventId}`;
    const fingerprint = eventFingerprint(event);
    const oldFingerprint = this.eventFingerprints.get(eventKey);
    if (oldFingerprint) {
      if (oldFingerprint !== fingerprint) throw new Error("EVENT_ID_COLLISION");
      return this.balance(click.userId);
    }
    const orderKey = `${event.network}:${event.storeId}:${event.merchantOrderId}`;
    const conversionKey = `${event.network}:${event.storeId}:${event.conversionId}:${event.lineItemId ?? "order"}`;
    const orderOwner = this.orderOwners.get(orderKey);
    const conversionOwner = this.conversionOwners.get(conversionKey);
    if (orderOwner && orderOwner !== click.userId) throw new Error("ORDER_ID_COLLISION");
    if (conversionOwner && conversionOwner !== click.userId) throw new Error("CONVERSION_ID_COLLISION");
    const oldState = this.components.get(conversionKey);
    if (oldState && oldState.userId !== click.userId) throw new Error("CONVERSION_ID_COLLISION");
    const split = rewardSplit(event.commissionPaise, click.platformFeeBps);
    const rewardAlreadyAttributed = [...this.components.values()]
      .filter((state) => state.merchantOrderId === event.merchantOrderId && state !== oldState)
      .reduce((total, state) => total + state.rewardPaise, 0);
    const remainingCap =
      click.maxCashbackPaise === undefined ? undefined : click.maxCashbackPaise - rewardAlreadyAttributed;
    const userRewardPaise =
      remainingCap === undefined
        ? split.userRewardPaise
        : remainingCap > 0
          ? Math.min(split.userRewardPaise, remainingCap)
          : 0;
    const nextState: ConversionState = {
      status: event.status,
      rewardPaise: userRewardPaise,
      userId: click.userId,
      merchantOrderId: event.merchantOrderId,
    };
    const pendingDelta = pendingAmount(nextState) - pendingAmount(oldState);
    const settledDelta = settledAmount(nextState) - settledAmount(oldState);
    const current = this.balance(click.userId);
    const next = structuredClone(current);
    const entries: RewardLedgerEntry[] = [];
    if (pendingDelta !== 0) {
      next.pendingPaise += pendingDelta;
      entries.push({
        entryId: `${eventKey}:pending:PENDING_DELTA`,
        userId: click.userId,
        kind: "PENDING_DELTA",
        amountPaise: pendingDelta,
        sourceId: `${eventKey}:pending`,
        occurredAt: event.occurredAt,
      });
    }
    if (settledDelta !== 0) {
      next.lifetimeEarnedPaise += settledDelta;
      if (settledDelta > 0) {
        const debtPayment = Math.min(next.reversalDebtPaise, settledDelta);
        next.reversalDebtPaise -= debtPayment;
        next.redeemablePaise += settledDelta - debtPayment;
      } else {
        const reversal = -settledDelta;
        const fromRedeemable = Math.min(next.redeemablePaise, reversal);
        next.redeemablePaise -= fromRedeemable;
        next.reversalDebtPaise += reversal - fromRedeemable;
      }
      entries.push({
        entryId: `${eventKey}:redeemable:REDEEMABLE_DELTA`,
        userId: click.userId,
        kind: "REDEEMABLE_DELTA",
        amountPaise: settledDelta,
        sourceId: `${eventKey}:redeemable`,
        occurredAt: event.occurredAt,
      });
    }
    assertProjection(next);
    for (const entry of entries) this.assertLedgerAvailable(entry);
    this.balances.set(click.userId, next);
    for (const entry of entries) this.appendLedger(entry);
    this.orderOwners.set(orderKey, click.userId);
    this.conversionOwners.set(conversionKey, click.userId);
    this.components.set(conversionKey, nextState);
    this.eventFingerprints.set(eventKey, fingerprint);
    return structuredClone(next);
  }
  requestRedemption(request: RedemptionRequest) {
    assertPositivePaise(request.amountPaise);
    if (!request.redemptionId || !request.userId || !request.requestedAt) throw new Error("INVALID_REDEMPTION");
    if (this.redemptions.has(request.redemptionId)) throw new Error("REDEMPTION_ID_COLLISION");
    const current = this.balance(request.userId);
    if (request.amountPaise > current.redeemablePaise) throw new Error("INSUFFICIENT_REDEEMABLE_BALANCE");
    const next = structuredClone(current);
    next.redeemablePaise -= request.amountPaise;
    next.reservedPaise += request.amountPaise;
    assertProjection(next);
    const entry: RewardLedgerEntry = {
      entryId: `${request.redemptionId}:reserved`,
      userId: request.userId,
      kind: "REDEMPTION_RESERVED",
      amountPaise: request.amountPaise,
      sourceId: request.redemptionId,
      occurredAt: request.requestedAt,
    };
    this.assertLedgerAvailable(entry);
    this.balances.set(request.userId, next);
    this.redemptions.set(request.redemptionId, {
      userId: request.userId,
      amountPaise: request.amountPaise,
      status: "reserved",
    });
    this.appendLedger(entry);
    return structuredClone(next);
  }
  releaseRedemption(redemptionId: string, occurredAt: string) {
    const redemption = this.redemptions.get(redemptionId);
    if (!redemption) throw new Error("REDEMPTION_NOT_FOUND");
    if (redemption.status === "released") return this.balance(redemption.userId);
    if (redemption.status !== "reserved") throw new Error("REDEMPTION_NOT_RESERVED");
    const next = this.balance(redemption.userId);
    next.reservedPaise -= redemption.amountPaise;
    next.redeemablePaise += redemption.amountPaise;
    assertProjection(next);
    const entry: RewardLedgerEntry = {
      entryId: `${redemptionId}:released`,
      userId: redemption.userId,
      kind: "REDEMPTION_RELEASED",
      amountPaise: redemption.amountPaise,
      sourceId: redemptionId,
      occurredAt,
    };
    this.assertLedgerAvailable(entry);
    this.balances.set(redemption.userId, next);
    redemption.status = "released";
    this.appendLedger(entry);
    return structuredClone(next);
  }
  deliverRedemption(delivery: RedemptionDelivery) {
    const redemption = this.redemptions.get(delivery.redemptionId);
    if (!redemption) throw new Error("REDEMPTION_NOT_FOUND");
    if (!delivery.issuerInventoryId) throw new Error("INVALID_ISSUER_INVENTORY_ID");
    if (redemption.status === "delivered") {
      if (redemption.issuerInventoryId !== delivery.issuerInventoryId) throw new Error("REDEMPTION_DELIVERY_COLLISION");
      return this.balance(redemption.userId);
    }
    if (redemption.status !== "reserved") throw new Error("REDEMPTION_NOT_RESERVED");
    const inventoryOwner = this.issuerInventoryOwners.get(delivery.issuerInventoryId);
    if (inventoryOwner && inventoryOwner !== delivery.redemptionId) throw new Error("ISSUER_INVENTORY_REUSED");
    const next = this.balance(redemption.userId);
    next.reservedPaise -= redemption.amountPaise;
    next.redeemedPaise += redemption.amountPaise;
    assertProjection(next);
    const entry: RewardLedgerEntry = {
      entryId: `${delivery.redemptionId}:delivered`,
      userId: redemption.userId,
      kind: "REDEMPTION_DELIVERED",
      amountPaise: redemption.amountPaise,
      sourceId: delivery.redemptionId,
      occurredAt: delivery.deliveredAt,
    };
    this.assertLedgerAvailable(entry);
    this.balances.set(redemption.userId, next);
    redemption.status = "delivered";
    redemption.issuerInventoryId = delivery.issuerInventoryId;
    this.issuerInventoryOwners.set(delivery.issuerInventoryId, delivery.redemptionId);
    this.appendLedger(entry);
    return structuredClone(next);
  }
  balance(userId: string) {
    return structuredClone(this.balances.get(userId) ?? emptyBalance());
  }
  ledger(userId: string) {
    return this.ledgerEntries.filter((entry) => entry.userId === userId).map((entry) => structuredClone(entry));
  }
  private assertLedgerAvailable(entry: RewardLedgerEntry) {
    const sourceKey = `${entry.kind}:${entry.sourceId}`;
    if (this.ledgerSourceKeys.has(sourceKey)) throw new Error("LEDGER_SOURCE_COLLISION");
  }
  private appendLedger(entry: RewardLedgerEntry) {
    this.assertLedgerAvailable(entry);
    this.ledgerSourceKeys.add(`${entry.kind}:${entry.sourceId}`);
    this.ledgerEntries.push(structuredClone(entry));
  }
}
