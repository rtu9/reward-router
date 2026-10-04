const required = [
  "ARM_CLIENT_ID",
  "ARM_SUBSCRIPTION_ID",
  "ARM_TENANT_ID",
  "TF_STATE_RESOURCE_GROUP",
  "TF_STATE_STORAGE_ACCOUNT",
  "TF_STATE_CONTAINER",
  "TF_STATE_KEY",
  "TF_VAR_resource_group_name",
  "TF_VAR_location",
  "TF_VAR_sql_server_name",
  "TF_VAR_sql_database_name",
  "TF_VAR_sql_admin_login",
  "TF_VAR_sql_admin_password",
  "TF_VAR_sql_sku_name",
  "TF_VAR_sql_auto_pause_delay_in_minutes",
  "TF_VAR_sql_min_capacity",
  "TF_VAR_sql_max_size_gb",
  "TF_VAR_sql_storage_account_type",
  "TF_VAR_static_web_app_name",
  "TF_VAR_application_insights_name",
  "TF_VAR_log_analytics_workspace_name",
  "TF_VAR_log_analytics_sku",
  "TF_VAR_log_analytics_retention_in_days",
  "TF_VAR_app_url",
  "TF_VAR_database_url",
  "TF_VAR_better_auth_secret",
  "TF_VAR_microsoft_client_id",
  "TF_VAR_microsoft_client_secret",
  "TF_VAR_better_auth_db_pool_min",
  "TF_VAR_better_auth_db_pool_max",
  "TF_VAR_reward_issuer",
  "TF_VAR_affiliate_webhook_max_age_seconds",
  "TF_VAR_default_platform_fee_bps",
  "TF_VAR_minimum_redemption_paise",
  "TF_VAR_maximum_redemption_paise",
  "TF_VAR_reconciliation_batch_size",
  "TF_VAR_account_history_limit",
  "TF_VAR_max_request_body_bytes",
  "TF_VAR_outbox_batch_size",
  "TF_VAR_outbox_lease_duration_seconds",
  "TF_VAR_outbox_max_attempts",
  "TF_VAR_outbox_backoff_multiplier_seconds",
  "TF_VAR_gift_card_encryption_key",
] as const;

const missing = required.filter((name) => !process.env[name]?.trim());
const errors: string[] = [];

const appUrl = process.env.TF_VAR_app_url?.trim();
if (appUrl && !/^https:\/\//.test(appUrl)) errors.push("TF_VAR_app_url must use HTTPS");

const databaseUrl = process.env.TF_VAR_database_url ?? "";
if (databaseUrl && !/(^|;)\s*Encrypt=true(;|$)/i.test(databaseUrl)) {
  errors.push("TF_VAR_database_url must contain Encrypt=true");
}
if (databaseUrl && /(^|;)\s*TrustServerCertificate=true(;|$)/i.test(databaseUrl)) {
  errors.push("TF_VAR_database_url must not contain TrustServerCertificate=true");
}

const rewardIssuer = process.env.TF_VAR_reward_issuer?.trim();
if (rewardIssuer && rewardIssuer.toLowerCase() !== "amazon") {
  errors.push("TF_VAR_reward_issuer must be Amazon for the initial product");
}

const outboxSettings = [
  "TF_VAR_outbox_dispatch_url",
  "TF_VAR_outbox_dispatch_secret",
  "TF_VAR_outbox_dispatch_timeout_ms",
].map((name) => process.env[name]?.trim() ?? "");
if (outboxSettings.some(Boolean) && !outboxSettings.every(Boolean)) {
  errors.push(
    "TF_VAR_outbox_dispatch_url, TF_VAR_outbox_dispatch_secret, and TF_VAR_outbox_dispatch_timeout_ms must be supplied together",
  );
}

const webhookSecrets = process.env.AFFILIATE_WEBHOOK_SECRETS_JSON?.trim();
if (webhookSecrets) {
  try {
    const parsed = JSON.parse(webhookSecrets) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      errors.push("AFFILIATE_WEBHOOK_SECRETS_JSON must be a JSON object");
    }
  } catch {
    errors.push("AFFILIATE_WEBHOOK_SECRETS_JSON must contain valid JSON");
  }
}

if (missing.length > 0 || errors.length > 0) {
  if (missing.length > 0) console.error(`Missing deployment configuration: ${missing.join(", ")}`);
  for (const error of errors) console.error(`Invalid deployment configuration: ${error}`);
  process.exitCode = 1;
} else {
  console.log("Deployment configuration contract is present and structurally valid.");
}
