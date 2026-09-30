# Architecture

## Stack
Next.js App Router, TypeScript, Tailwind CSS, daisyUI, Azure Cosmos DB, and Netlify/Azure-compatible deployment. AI is not part of the product architecture.

## Reward flow
Activation -> immutable click/tracking token -> authenticated affiliate conversion -> merchant order/component -> pending -> reconciled settlement -> redeemable -> redemption reservation -> issuer-backed delivery.

Affiliate approval is not settlement. Unmatched, ambiguous, unauthenticated, or colliding provider events change no balance.

## Accounting
All money is integer paise. Provider event IDs are namespaced by network. Order and conversion ownership is immutable across users. Financial evidence is append-only; projections must be rebuildable. Partial returns and revised commissions are deltas. Post-redemption reversals consume redeemable value first and create explicit debt for any remainder.

## Persistence
Production uses Cosmos and fails closed if it is unavailable or incomplete. Memory repositories are test/development only. Partitioning and transactional boundaries must preserve idempotency while minimizing RU usage.

## Scalability
Prefer stateless application instances, bounded reconciliation batches, indexed point/partition queries, cached static catalog content where safe, and no polling loops that burn free-tier resources. Scale decisions are based on measured RU/function/runtime consumption, not assumptions.
