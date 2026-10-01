# Configuration

Required production values are `APP_URL`, a Prisma SQL Server `DATABASE_URL` for Azure SQL with certificate validation enabled, `GIFT_CARD_ENCRYPTION_KEY`, and real affiliate adapter secrets when an adapter is enabled.

Azure Static Web Apps supplies the authenticated client principal. No development authentication provider or runtime test account is allowed.

Tunable values are `DEFAULT_PLATFORM_FEE_BPS`, `MINIMUM_REDEMPTION_PAISE`, `MAXIMUM_REDEMPTION_PAISE`, and `RECONCILIATION_BATCH_SIZE`. The fee defaults to 0 basis points and is snapshotted at activation.

Never expose secrets through `NEXT_PUBLIC_*`.
