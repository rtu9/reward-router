# Operator onboarding

RewardRouter is designed so the operator supplies credentials and approved commercial configuration once. It does not ask the application to hold bank details, affiliate login passwords, or gift-card plaintext outside the encrypted inventory operation.

## What you provide

### Identity and deployment

Create a Microsoft Entra application for the production origin. Register this callback URL:

```text
<APP_URL>/api/auth/callback/microsoft
```

Store the client ID, client secret, and optional tenant restriction in the GitHub secret store. The application supports Microsoft OAuth in production; the CI email/password provider exists only inside the ephemeral test setup.

Create or identify the Azure subscription, resource group, SQL server/database, Static Web App, Terraform state storage account, and an Azure workload identity with permission to provision those resources. Existing Azure resources must be imported into the Terraform state before an apply.

### Affiliate accounts

For each approved platform:

1. Join the platform or affiliate network and complete its merchant approval and incentive-permission requirements.
2. Create the merchant tracking link or destination URL and identify the tracking parameter that carries the RewardRouter click token.
3. Configure the network callback, or an operator-owned adapter, to send the signed canonical event described in `docs/AFFILIATE-INTEGRATION.md`.
4. Store only the webhook HMAC secret in deployment secrets. Provider API credentials stay in the provider or adapter secret store and are not entered into the RewardRouter database.
5. Add the verified store record with the admin operation and leave it disabled until a controlled click, conversion, and settlement have been verified.

The application does not automatically discover merchants or infer a provider's tracking schema. That is the one provider-specific integration boundary that must be supplied or certified by the operator.

### Affiliate payout bank account

Configure the bank account in each affiliate network's payout settings. If the network already has a verified payout account, no RewardRouter setting is needed. RewardRouter records the exact commission and settlement evidence reported by the network; it does not receive the affiliate payout or store bank-account numbers.

Do not send bank details to the application, GitHub, Terraform variables, logs, or this repository.

### User gift-card redemption

The initial product is Amazon gift cards only. User redemption is not a bank transfer. An authorized administrator must purchase or receive real Amazon gift-card inventory and load each code/PIN through the protected admin operation. Codes are encrypted with `GIFT_CARD_ENCRYPTION_KEY`, are never listed or logged in plaintext, and are shown only to the owning signed-in user after an atomic redemption.

If bank-transfer rewards are desired later, that is a separate payout product requiring a provider, verification, fraud controls, and a new audited ledger flow. It is not enabled by adding bank details to this application.

## GitHub configuration

The deployment workflow reads the following repository secrets and variables. Values are intentionally not committed or printed by the preflight.

Required secrets:

- `AZURE_CLIENT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_TENANT_ID`
- `AZURE_SQL_ADMIN_PASSWORD`
- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` (and optional `MICROSOFT_TENANT_ID`)
- `GIFT_CARD_ENCRYPTION_KEY`
- optional `AFFILIATE_WEBHOOK_SECRETS_JSON`, when a live network is enabled
- optional `OUTBOX_DISPATCH_SECRET`, only when the outbox dispatcher is enabled

Required variables:

- Terraform resource and state settings: `AZURE_RESOURCE_GROUP_NAME`, `AZURE_LOCATION`, `AZURE_SQL_SERVER_NAME`, `AZURE_SQL_DATABASE_NAME`, `AZURE_SQL_ADMIN_LOGIN`, `AZURE_SQL_SKU_NAME`, `AZURE_SQL_AUTO_PAUSE_DELAY_IN_MINUTES`, `AZURE_SQL_MIN_CAPACITY`, `AZURE_SQL_MAX_SIZE_GB`, `AZURE_SQL_STORAGE_ACCOUNT_TYPE`, `TF_STATE_RESOURCE_GROUP`, `TF_STATE_STORAGE_ACCOUNT`, `TF_STATE_CONTAINER`, `TF_STATE_KEY`
- Observability names: `AZURE_STATIC_WEB_APP_NAME`, `AZURE_APPLICATION_INSIGHTS_NAME`, `AZURE_LOG_ANALYTICS_WORKSPACE_NAME`, `AZURE_LOG_ANALYTICS_SKU`, `AZURE_LOG_ANALYTICS_RETENTION_IN_DAYS`
- Application URL and runtime limits: `APP_URL`, `BETTER_AUTH_DB_POOL_MIN`, `BETTER_AUTH_DB_POOL_MAX`, `DEFAULT_PLATFORM_FEE_BPS`, `MINIMUM_REDEMPTION_PAISE`, `MAXIMUM_REDEMPTION_PAISE`, `RECONCILIATION_BATCH_SIZE`, `ACCOUNT_HISTORY_LIMIT`, `MAX_REQUEST_BODY_BYTES`, `RELAY_BATCH_SIZE`, `OUTBOX_LEASE_DURATION_SECONDS`, `OUTBOX_MAX_ATTEMPTS`, `OUTBOX_BACKOFF_MULTIPLIER_SECONDS`, `AFFILIATE_WEBHOOK_MAX_AGE_SECONDS`, `REWARD_ISSUER`
- `REWARD_ISSUER` must be `Amazon` for this initial product.
- Optional dispatcher settings: `OUTBOX_DISPATCH_URL`, `OUTBOX_DISPATCH_TIMEOUT_MS`. Supply both together with `OUTBOX_DISPATCH_SECRET`; set `OUTBOX_DISPATCH_ENABLED=true` only after all three are configured.

Run the repository's deployment preflight before dispatching a production workflow:

```sh
npm run deploy:check
```

The same check runs before Terraform initialization in GitHub Actions and reports missing names without exposing secret values.

## Launch order

1. Configure the Azure OIDC/Terraform state values and import existing resources.
2. Configure Microsoft OAuth and deploy the application with `REWARD_ISSUER=Amazon`.
3. Sign in with the operator account, then run `npm run admin:grant` against the production database for that account.
4. Add one real, approved store with its real tracking destination, parameter, network, verified incentive-permission timestamp, and configured cap. Keep it disabled until certification.
5. Configure the network adapter/webhook and secret, then perform a controlled click and verify pending, approved/rejected, and settled events. Confirm that an unmatched event creates no reward.
6. Load real Amazon inventory through the admin operation and test one redemption with a real account. Confirm that the code is retrievable from redemption history and that the inventory item cannot be reused.
7. Enable the store only after the controlled evidence is reviewed. Repeat the browser smoke test against the deployed origin.

The remaining launch decisions are intentionally external: affiliate agreements and provider certification, the payout account held by each network, real gift-card procurement, DNS, and Azure/GitHub credentials. The application fails closed when any of these are absent; it does not manufacture a merchant, commission, settlement, balance, bank account, or gift card.
