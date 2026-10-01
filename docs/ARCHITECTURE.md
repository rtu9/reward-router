# Architecture

## Stack
Next.js App Router, TypeScript, Tailwind CSS, daisyUI, Prisma ORM, Azure SQL Database, and Azure Static Web Apps.

## Reward flow
Activation -> immutable click/tracking token -> authenticated affiliate conversion -> merchant order/component -> pending -> reconciled settlement -> redeemable -> redemption reservation -> issuer-backed delivery.

Affiliate approval is not settlement. Unmatched, ambiguous, unauthenticated, or colliding provider events change no balance.

## Accounting
Money is integer paise stored as SQL BIGINT. Financial evidence is append-only and balance projections are rebuildable from ledger deltas. Partial returns and revised commissions are deltas. Post-redemption reversals consume redeemable value first and create explicit debt for any remainder.

## Persistence
Azure SQL is the only application persistence path. Prisma owns schema, migrations, and typed data access. Financial read/modify/write operations use short serializable transactions with bounded retries for write conflicts. No memory or alternate database fallback exists.

## Hosting
Azure Static Web Apps is the web host and authentication boundary. The application independently enforces authorization. SQL access is server-side only.

## Cost discipline
The initial infrastructure targets Azure SQL's free allowance and SWA Free. If a free resource pauses or reaches a limit, the application fails explicitly rather than substituting synthetic data.
