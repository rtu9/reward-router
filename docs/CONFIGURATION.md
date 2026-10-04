# Configuration

Required production values are `APP_URL`, an encrypted `DATABASE_URL` for Azure SQL/node-mssql with certificate validation enabled, `BETTER_AUTH_SECRET`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `BETTER_AUTH_DB_POOL_MIN`, `BETTER_AUTH_DB_POOL_MAX`, `GIFT_CARD_ENCRYPTION_KEY`, `REWARD_ISSUER`, `AFFILIATE_WEBHOOK_MAX_AGE_SECONDS`, `DEFAULT_PLATFORM_FEE_BPS`, `MINIMUM_REDEMPTION_PAISE`, `MAXIMUM_REDEMPTION_PAISE`, `RECONCILIATION_BATCH_SIZE`, `ACCOUNT_HISTORY_LIMIT`, `MAX_REQUEST_BODY_BYTES`, `RELAY_BATCH_SIZE`, `OUTBOX_LEASE_DURATION_SECONDS`, `OUTBOX_MAX_ATTEMPTS`, and `OUTBOX_BACKOFF_MULTIPLIER_SECONDS`. Set `REWARD_ISSUER=Amazon` for the initial product. `MICROSOFT_TENANT_ID` may be set to constrain the Microsoft tenant.

Example SQL URL shape:

`Server=<server>.database.windows.net,1433;Database=reward-router;User Id=<user>;Password=<secret>;Encrypt=true;TrustServerCertificate=false`

BetterAuth handles Microsoft OAuth at `/api/auth/[...all]` and persists users, accounts, sessions, and verification records in Azure SQL. `BETTER_AUTH_DB_POOL_MIN` and `BETTER_AUTH_DB_POOL_MAX` are required for its MSSQL pool. `MICROSOFT_TENANT_ID` is optional; when present it restricts sign-in to that tenant. No development authentication provider, runtime test account, or SWA client-principal bridge is allowed.

All numeric operational settings are mandatory operator configuration; there are no application defaults for fees, redemption thresholds, request budgets, account history, or relay timing. The fee is snapshotted at activation. Each enabled store must have a positive `maxCashbackPaise` configured through the admin store API; the value is snapshotted onto each click and caps the reward derived from the exact settled commission.

Affiliate secrets are network-specific and loaded dynamically as `AFFILIATE_WEBHOOK_SECRET_<NETWORK>`. The canonical HMAC contract is documented in `AFFILIATE-INTEGRATION.md`; no provider-specific credential or endpoint is embedded in source.

The outbox relay is fail-closed until an operator configures `OUTBOX_DISPATCH_URL`, `OUTBOX_DISPATCH_SECRET`, and `OUTBOX_DISPATCH_TIMEOUT_MS`. The relay sends each event as a signed JSON `POST` and marks it delivered only after a successful 2xx response. Terraform and the scheduler workflow accept these values without providing defaults; an unset dispatcher causes an explicit relay configuration error.

Drizzle schema configuration lives in `drizzle.config.ts`; generated migration state lives in `drizzle/`. Production schema changes are migration-only.

Never expose secrets through `NEXT_PUBLIC_*`. Configure the BetterAuth secret, Microsoft OAuth credentials, reward issuer, webhook secrets, encryption key, and pool settings through Terraform-managed Static Web Apps application settings; keep `APP_URL` in the deployment environment configuration rather than embedding a host in source or workflow code. See `infra/terraform/README.md`.
