# RewardRouter

Transparent affiliate rewards based on the exact commission received for each tracked order.

## Core promise
Pending appears only when an authenticated affiliate source reports a matching conversion. Redeemable increases only after that exact commission is reconciled as settled. Platform fee/reward-sharing configuration is operator-controlled rather than hardcoded.

## Stack
Next.js App Router, TypeScript, daisyUI, Azure Static Web Apps, BetterAuth, Azure SQL Database, Drizzle ORM, Kysely, and node-mssql. BetterAuth owns Microsoft OAuth and SQL-backed sessions; the application owns database-backed roles. Stateless messaging uses a transactional outbox inspired by Eventuate Tram's SQL polling model; the Java framework itself is not embedded in the TypeScript application. Terraform is the canonical deployment definition; Floci-az is included for local Azure control-plane compatibility checks.

## Development
Runtime verification uses the checked-in Docker Compose stack. Provide operator-owned values for `MSSQL_SA_PASSWORD`, `BETTER_AUTH_SECRET`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `GIFT_CARD_ENCRYPTION_KEY`, `REWARD_ISSUER=Amazon`, `AFFILIATE_WEBHOOK_MAX_AGE_SECONDS`, all required monetary, request-size, account-history, relay, URL, port, and pool settings. `MICROSOFT_TENANT_ID` is optional and can restrict the Microsoft tenant. Then run:

Provider-specific `AFFILIATE_WEBHOOK_SECRET_<NETWORK>` values may be placed in an ignored `.env.compose.local` file for the app container. Never commit that file.

```sh
npm ci
docker compose up --build --wait
REWARD_ROUTER_BASE_URL="$APP_URL" npm run test:e2e
```

`MSSQL_PORT`, `FLOCI_AZ_PORT`, and `APP_PORT` are host-port settings; set alternate values if another local container already owns the defaults. The Compose services still communicate on their fixed internal SQL, Floci, and application ports.

Stop the environment with `docker compose down --volumes`. Do not start a separate Next.js, SQL Server, or SWA process. Run the local push gates directly with `npm run check`, `npm run typecheck`, `npm test`, and `npm run build`.

Store caps are configured per verified platform through the admin store API. The homepage and store catalog read those live caps from SQL, and each tracked click snapshots its cap across all conversion components for that order. Amazon is the only initial gift-card issuer; adding another issuer later is an explicit configuration and product change.

Affiliate provider mapping and the signed event contract are in `docs/AFFILIATE-INTEGRATION.md`. The remaining external setup is merchant/network affiliation, provider credentials, approved tracking links, and real Amazon inventory.

The operator setup sequence, GitHub/Terraform configuration names, payout-account boundary, and the items that cannot be automated are in `docs/OPERATOR-ONBOARDING.md`.

## Documentation
Start at `docs/START-HERE.md`. Production evidence belongs in `docs/VALIDATION.md`.

Infrastructure setup starts at `infra/terraform/README.md`.

## AI
No AI feature is required by the current product, so no AI provider dependency is included.
