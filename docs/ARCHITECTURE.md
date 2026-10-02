# Architecture

## Stack
Next.js App Router, TypeScript, Tailwind CSS, daisyUI, Drizzle ORM, node-mssql, Azure SQL Database, and Azure Static Web Apps.

## Reward flow
Activation -> immutable click/tracking token -> authenticated affiliate conversion -> merchant order/component -> pending -> reconciled settlement -> redeemable -> redemption reservation -> issuer-backed delivery.

Affiliate approval is not settlement. Unmatched, ambiguous, unauthenticated, or colliding provider events change no balance.

## Accounting
Money is integer paise stored as SQL BIGINT. Financial evidence is append-only and balance projections are rebuildable from ledger deltas. Partial returns and revised commissions are deltas. Post-redemption reversals consume redeemable value first and create explicit debt for any remainder.

## Persistence
Azure SQL is the only production application database. Drizzle owns the typed MSSQL schema/query layer and node-mssql owns the pooled TDS connection. Financial mutations use short SQL transactions, unique idempotency constraints, and append-only evidence. No Cosmos, Prisma, memory database, or alternate production persistence fallback exists.

## Stateless messaging / transactional outbox
The messaging design follows Eventuate Tram's transactional-outbox pattern: domain state and an outbox row are written in the same Azure SQL transaction. A stateless relay polls pending outbox rows, leases them, delivers them to the configured channel, then marks delivery. SQL Server uses polling rather than transaction-log tailing. The Java Eventuate Tram runtime is not embedded in this TypeScript application.

Initial outbox topics include click-created and ledger-applied events. Consumers must be idempotent by topic/message key.

## Hosting
Azure Static Web Apps is the web host and authentication boundary. The application independently enforces authorization. SQL access is server-side only. Managed SWA functions support HTTP triggers; a timer-driven relay requires a separately deployed Azure Function or another explicit scheduler.

## Cost discipline
The initial infrastructure targets Azure SQL's monthly free allowance and SWA Free. SQL queries are indexed and bounded, outbox processing is batched, and no always-on broker is required for MVP. If a free resource pauses or reaches a limit, the application fails explicitly rather than substituting synthetic data.
