# Configuration

Required production values are `APP_URL`, an encrypted `DATABASE_URL` for Azure SQL/node-mssql with certificate validation enabled, `GIFT_CARD_ENCRYPTION_KEY`, and real affiliate adapter secrets when an adapter is enabled.

Example SQL URL shape:

`Server=<server>.database.windows.net,1433;Database=reward-router;User Id=<user>;Password=<secret>;Encrypt=true;TrustServerCertificate=false`

Azure Static Web Apps supplies the authenticated client principal. No development authentication provider or runtime test account is allowed.

Tunable values are `DEFAULT_PLATFORM_FEE_BPS`, `MINIMUM_REDEMPTION_PAISE`, `MAXIMUM_REDEMPTION_PAISE`, and `RECONCILIATION_BATCH_SIZE`. The fee defaults to 0 basis points and is snapshotted at activation.

Drizzle schema configuration lives in `drizzle.config.ts`; generated migration state lives in `drizzle/`. Production schema changes are migration-only.

Never expose secrets through `NEXT_PUBLIC_*`.
