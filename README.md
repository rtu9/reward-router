# RewardRouter

Transparent affiliate rewards based on the exact commission received for each tracked order.

## Core promise
Pending appears only when an authenticated affiliate source reports a matching conversion. Redeemable increases only after that exact commission is reconciled as settled. Platform fee/reward-sharing configuration is operator-controlled rather than hardcoded.

## Stack
Next.js App Router, TypeScript, daisyUI, Azure Static Web Apps, Azure SQL Database, Drizzle ORM and node-mssql. Stateless messaging uses a transactional outbox inspired by Eventuate Tram's SQL polling model; the Java framework itself is not embedded in the TypeScript application.

## Development
Create a local SQL Server database, set `DATABASE_URL`, then run `npm ci`, `npm run db:migrate`, `npm run check:ci`, and `npm run test:e2e`.

## Documentation
Start at `docs/START-HERE.md`. Production evidence belongs in `docs/VALIDATION.md`.

## AI
No AI feature is required by the current product, so no AI provider dependency is included.
