# Product specification

## Purpose
RewardRouter is a store-discovery and affiliate-reward service. A user activates an eligible merchant, shops on the merchant site, and receives a reward derived from the exact affiliate commission attributed and ultimately settled for that order.

## User navigation
Home -> Stores -> tracked activation -> merchant -> Dashboard -> Orders/Rewards -> Redeem. The dashboard must show lifetime earned, pending, redeemable, reserved/delivering, redeemed, and any reversal debt in understandable language.

## Attribution requirements
Every activation creates a unique click/tracking identity. Incoming affiliate events must map deterministically to the original click, store, network, merchant order, conversion, and line item when available. Duplicate events are idempotent. Reuse of an event ID with changed data, or cross-user order/conversion ownership, fails closed into reconciliation.

## Reward lifecycle
Reported pending/approved commission creates pending reward only. Redeemable reward is created only from reconciled settlement evidence. The user reward is computed from actual commission and the fee/share configuration captured for the click/order. Rejections, returns, cancellations, commission revisions, and post-settlement reversals must be represented explicitly.

## Redemption
Initial fulfilment uses one issuer-backed gift-card/reward method, not an internal transferable wallet. A redemption reserves balance atomically. Successful delivery consumes the reservation; failed delivery releases it. Reward inventory identities are single-use and secrets are encrypted at rest. Direct account-credit claims must not be made without an issuer contract/API that supports them.

## Administration
Operators configure stores, affiliate networks, reward-share/platform-fee basis points, redemption thresholds, reconciliation batch sizes, merchant eligibility, and fulfilment inventory. No merchant is enabled until incentive/cashback terms permit the program.

## Future
Browser extension activation, cross-store product matching, price history, target-price alerts, email/web notifications, and lowest-price comparison are later modules and must not weaken attribution or accounting invariants.
