# Configuration

Business values are runtime configuration, not hardcoded merchant logic.

Required production categories: `APP_URL`, authentication secrets/provider settings, `DATABASE_MODE=cosmos`, Cosmos endpoint/key/database/container, `GIFT_CARD_ENCRYPTION_KEY`, affiliate adapter secrets, and administrator identity configuration.

Tunable values include `DEFAULT_PLATFORM_FEE_BPS`, `MINIMUM_REDEMPTION_PAISE`, `MAXIMUM_REDEMPTION_PAISE`, and `RECONCILIATION_BATCH_SIZE`. Store-specific fee/share configuration should eventually be admin-managed and captured immutably at activation so later configuration changes cannot rewrite historical rewards.

Do not expose secrets through `NEXT_PUBLIC_*` variables.
