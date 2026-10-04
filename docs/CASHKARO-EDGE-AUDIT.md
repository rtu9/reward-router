# CashKaro edge-case audit

Reviewed 2026-10-04 against CashKaro's public customer pages. This is a product comparison, not a claim that RewardRouter has access to CashKaro's private systems or agreements.

## Observed customer controls

- CashKaro asks the user to start at the store page, review the store's rates and terms, then click through before adding products. Its general shopping guide describes the click-out, pending reward, retailer confirmation, and confirmed/cancelled lifecycle: [How to shop via CashKaro](https://cashkaro.com/gethelp/how-cashkaro-works/how-to-shop-via-cashkaro).
- CashKaro's terms say that the retailer/network must track and pay the qualifying transaction. The public terms also describe return, cancellation, fraud, VPN, pop-up-blocker, and multi-account conditions, and allow an actual received commission to differ from an advertised rate: [CashKaro terms](https://cashkaro.com/terms-conditions).
- CashKaro provides a missing-reward flow that asks for retailer, purchase date, order ID, and order amount: [Missing cashback help](https://cashkaro.com/gethelp/my-cashback-rewards-is-missing/my-cashback-rewards-did-not-track-what-can-i-do).
- CashKaro publishes retailer-specific rules and timelines. Its Amazon page includes category rates, zero-rate exclusions, app/account restrictions, a missing-reward deadline, multi-item behavior, and different validation windows: [Amazon store page](https://cashkaro.com/stores/amazon).
- CashKaro separates confirmed earnings from redemption and exposes threshold and delivery expectations for bank transfer or gift cards: [Cashback payment help](https://cashkaro.com/gethelp/payment-related/how-can-i-request-my-cashback-payment).

## RewardRouter coverage

Implemented controls:

- A click is immutable and carries the platform-fee and per-store maximum-cashback snapshots.
- Provider events are HMAC-authenticated, idempotent, collision-checked, attributed to exactly one click/order/component, and kept pending until settlement evidence exists.
- Revisions and reversals are append-only ledger deltas. The user reward is calculated from actual provider commission, then bounded by the configured fee and click-level cap.
- Amazon is the only initial issuer. Inventory is operator-loaded, encrypted at rest, reserved atomically, non-reusable, and delivered through an owner-scoped recovery endpoint.
- The ordered transaction journal records click, conversion, settlement, ledger, inventory, and redemption transitions in the same SQL transaction as their projections. Projection replay helpers and tests are included.
- The public catalog reads live store caps from SQL and does not manufacture merchants, rates, orders, balances, or inventory.

Known boundaries before affiliation launch:

- Store-specific category rates, exclusions, app/deep-link eligibility, coupon rules, tracking/confirmation windows, and the public offer-terms display need real network agreement data. The current catalog intentionally presents a configurable upper limit, not a guaranteed rate.
- The orders page now accepts a missing-reward claim containing the store, order reference, purchase date, and order amount. It creates an idempotent, append-only unresolved reconciliation case and adds no balance; a signed provider event or operator-reviewed provider evidence is still required before any credit.
- Claim resolution, provider-specific deadlines, and retailer support escalation remain operator work. The application does not guess a commission from the claimed order amount.
- There is no bank-transfer payout feature and no bank-detail collection. The initial product pays only from real Amazon gift-card inventory; affiliate-network payout bank details belong in the network account, not this application.
- Risk controls for VPNs, coupon overwrites, multiple merchant accounts, bulk orders, self-referrals, and device/app handoffs require provider-specific signals. The application must not infer success from a user assertion or create synthetic commission.
- Email or push notification delivery is optional infrastructure. The outbox records the event, but no notification is claimed delivered until an explicitly configured dispatcher succeeds.

The safe launch sequence is therefore: configure one approved affiliate relationship, publish only its verified destination and terms, send controlled signed events, reconcile real settlement evidence, load real Amazon inventory, and verify the complete authenticated redemption flow in the deployed environment.
