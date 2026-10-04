# Affiliate integration contract

RewardRouter deliberately has one provider-neutral ingestion contract. A network adapter may be added for Amazon Associates, Cuelinks, Impact, CJ, Rakuten, or another approved network without changing the click, attribution, ledger, settlement, or redemption rules. Provider credentials, merchant approvals, tracking parameters, and webhook mappings remain operator-owned work.

## User journey

The supported journey is:

1. A signed-in user activates a verified store from `/api/go/[slug]`.
2. The application creates an immutable click and tracking token, then redirects to the configured HTTPS merchant destination.
3. The affiliate network reports a conversion through `POST /api/affiliate/events`.
4. A matching event creates or revises a pending reward. An unmatched, ambiguous, replayed-with-changes, or colliding event creates no credit.
5. A later approved or rejected event revises the same conversion component. Only settlement evidence moves the exact net reward to redeemable balance.
6. Returns and reversals create ledger deltas or reversal debt; they never silently disappear.
7. The user redeems redeemable balance against encrypted, on-hand gift-card inventory. Amazon is the only configured initial issuer.

Users can submit missing-reward evidence from the orders page. A claim records the user-supplied store, order reference, date, and amount as an unresolved reconciliation case and an append-only journal event. It never creates a reward; only authenticated provider evidence can do that.

This follows the useful parts of the CashKaro model: the user visits the store through the reward link, the transaction remains pending until the retailer/network confirms it, and withdrawal is available only after the reward is confirmed. RewardRouter keeps the provider settlement evidence and exact commission as the authority rather than treating an advertised cashback rate as a guarantee. See [CashKaro stores](https://cashkaro.com/stores) and [CashKaro terms](https://cashkaro.com/terms-conditions) for the referenced consumer flow and confirmation caveats.

## Signed webhook

The adapter must send the canonical JSON body to:

```text
POST /api/affiliate/events
x-affiliate-timestamp: <unix seconds>
x-affiliate-signature: sha256=<lowercase or uppercase HMAC-SHA256 hex>
```

The HMAC input is the exact raw request body prefixed by the timestamp:

```text
<unix seconds>.<raw JSON body>
```

The secret is loaded at request time from `AFFILIATE_WEBHOOK_SECRET_<NETWORK>`, where the network is trimmed, lowercased, and converted from `.`/`-` to `_` for the environment variable suffix. The timestamp must be within `AFFILIATE_WEBHOOK_MAX_AGE_SECONDS`. Missing secrets, invalid signatures, and stale timestamps fail closed.

## Canonical event body

Provider adapters must map their payload into these fields:

```json
{
  "eventId": "provider-event-id",
  "network": "provider-network",
  "trackingToken": "reward-router-token",
  "conversionId": "provider-conversion-id",
  "merchantOrderId": "merchant-order-id",
  "lineItemId": "optional-line-item-id",
  "storeId": "optional-reward-router-store-id",
  "status": "pending",
  "salePaise": "100000",
  "commissionPaise": "10000",
  "orderedAt": "2026-10-04T12:00:00.000Z",
  "occurredAt": "2026-10-04T12:01:00.000Z",
  "settlementReference": "optional-settlement-reference"
}
```

`status` is one of `pending`, `approved`, `rejected`, or `settled`. Money is integer paise. `commissionPaise` is the actual commission reported by the provider, not a catalog estimate. The application applies the operator-configured platform fee and the max cashback amount captured on the click across all conversion components for that merchant order. It never credits an event merely because a provider payload is syntactically valid.

The user reward can never exceed the actual commission used for the pending or settled event. The platform fee is applied to that commission first, and the click-level cap can reduce the user reward further. No separate transaction charge is added to the user reward or paid from an unverified balance; any operator cost must be represented by the configured platform fee. If settlement reports a lower commission than the pending estimate, the append-only ledger records the correction before the amount becomes redeemable.

## What remains operator-owned

Before enabling a store, the operator must obtain the merchant/network agreement, confirm incentive permission, configure the HTTPS destination and tracking parameter, create the network webhook secret, and verify a provider sandbox or controlled real transaction. The operator must also load real Amazon gift-card inventory through the admin operation. No provider credentials, merchant success, settlement success, or gift-card code is fabricated by the application.
