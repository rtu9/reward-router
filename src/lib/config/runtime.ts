export interface RuntimeConfig {
  databaseUrl: string;
  appUrl?: string;
  defaultPlatformFeeBps: number;
  minimumRedemptionPaise: number;
  maximumRedemptionPaise: number;
  reconciliationBatchSize: number;
  accountHistoryLimit: number;
  maxRequestBodyBytes: number;
  outboxBatchSize: number;
  outboxLeaseDurationSeconds: number;
  outboxMaxAttempts: number;
  outboxBackoffMultiplierSeconds: number;
}

export interface BetterAuthRuntimeConfig {
  databaseUrl: string;
  appUrl: string;
  betterAuthSecret: string;
  microsoftClientId: string;
  microsoftClientSecret: string;
  microsoftTenantId?: string;
  betterAuthDbPoolMin: number;
  betterAuthDbPoolMax: number;
}

export interface RewardRuntimeConfig {
  rewardIssuer: string;
  affiliateWebhookMaxAgeSeconds: number;
}

export const INITIAL_REWARD_ISSUER = "Amazon";

function nonNegativeBps(value: string | undefined, name: string) {
  const resolved = Number(requiredValue(value, name));
  if (!Number.isSafeInteger(resolved) || resolved < 0 || resolved > 10_000) throw new Error(`INVALID_${name}`);
  return resolved;
}

function positiveInteger(value: string | undefined, name: string) {
  const resolved = Number(requiredValue(value, name));
  if (!Number.isSafeInteger(resolved) || resolved <= 0) throw new Error(`INVALID_${name}`);
  return resolved;
}

function requiredValue(value: string | undefined, name: string) {
  if (!value) throw new Error(`MISSING_${name}`);
  return value;
}

function nonNegativeInteger(value: string | undefined, name: string) {
  const resolved = Number(requiredValue(value, name));
  if (!Number.isSafeInteger(resolved) || resolved < 0) throw new Error(`INVALID_${name}`);
  return resolved;
}

function validateDatabaseUrl(value: string | undefined, nodeEnv: string | undefined) {
  if (!value) throw new Error("MISSING_DATABASE_URL");
  if (!/(^|;)\s*Server=/i.test(value) || !/(^|;)\s*Database=/i.test(value)) {
    throw new Error("DATABASE_URL_MUST_BE_MSSQL_CONNECTION_STRING");
  }
  if (!/(^|;)\s*Encrypt=true(;|$)/i.test(value)) throw new Error("DATABASE_URL_MUST_ENABLE_TLS");
  if (nodeEnv === "production" && /(^|;)\s*TrustServerCertificate=true(;|$)/i.test(value)) {
    throw new Error("PRODUCTION_DATABASE_MUST_VALIDATE_TLS");
  }
  return value;
}

export function getRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const databaseUrl = validateDatabaseUrl(env.DATABASE_URL, env.NODE_ENV);
  const minimumRedemptionPaise = positiveInteger(env.MINIMUM_REDEMPTION_PAISE, "MINIMUM_REDEMPTION_PAISE");
  const maximumRedemptionPaise = positiveInteger(env.MAXIMUM_REDEMPTION_PAISE, "MAXIMUM_REDEMPTION_PAISE");
  if (minimumRedemptionPaise > maximumRedemptionPaise) throw new Error("INVALID_REDEMPTION_RANGE");
  return {
    databaseUrl,
    appUrl: env.APP_URL,
    defaultPlatformFeeBps: nonNegativeBps(env.DEFAULT_PLATFORM_FEE_BPS, "DEFAULT_PLATFORM_FEE_BPS"),
    minimumRedemptionPaise,
    maximumRedemptionPaise,
    reconciliationBatchSize: positiveInteger(env.RECONCILIATION_BATCH_SIZE, "RECONCILIATION_BATCH_SIZE"),
    accountHistoryLimit: positiveInteger(env.ACCOUNT_HISTORY_LIMIT, "ACCOUNT_HISTORY_LIMIT"),
    maxRequestBodyBytes: positiveInteger(env.MAX_REQUEST_BODY_BYTES, "MAX_REQUEST_BODY_BYTES"),
    outboxBatchSize: positiveInteger(env.RELAY_BATCH_SIZE, "RELAY_BATCH_SIZE"),
    outboxLeaseDurationSeconds: positiveInteger(env.OUTBOX_LEASE_DURATION_SECONDS, "OUTBOX_LEASE_DURATION_SECONDS"),
    outboxMaxAttempts: positiveInteger(env.OUTBOX_MAX_ATTEMPTS, "OUTBOX_MAX_ATTEMPTS"),
    outboxBackoffMultiplierSeconds: nonNegativeInteger(
      env.OUTBOX_BACKOFF_MULTIPLIER_SECONDS,
      "OUTBOX_BACKOFF_MULTIPLIER_SECONDS",
    ),
  };
}

export function getBetterAuthRuntimeConfig(env: NodeJS.ProcessEnv = process.env): BetterAuthRuntimeConfig {
  const runtime = getRuntimeConfig(env);
  const appUrl = requiredValue(env.APP_URL, "APP_URL");
  try {
    const parsed = new URL(appUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("INVALID_APP_URL");
    if (env.NODE_ENV === "production" && parsed.protocol !== "https:") throw new Error("INVALID_APP_URL");
  } catch {
    throw new Error("INVALID_APP_URL");
  }

  const betterAuthDbPoolMin = nonNegativeInteger(env.BETTER_AUTH_DB_POOL_MIN, "BETTER_AUTH_DB_POOL_MIN");
  const betterAuthDbPoolMax = positiveInteger(env.BETTER_AUTH_DB_POOL_MAX, "BETTER_AUTH_DB_POOL_MAX");
  if (betterAuthDbPoolMin > betterAuthDbPoolMax) throw new Error("INVALID_BETTER_AUTH_DB_POOL_RANGE");

  return {
    databaseUrl: runtime.databaseUrl,
    appUrl,
    betterAuthSecret: requiredValue(env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET"),
    microsoftClientId: requiredValue(env.MICROSOFT_CLIENT_ID, "MICROSOFT_CLIENT_ID"),
    microsoftClientSecret: requiredValue(env.MICROSOFT_CLIENT_SECRET, "MICROSOFT_CLIENT_SECRET"),
    microsoftTenantId: env.MICROSOFT_TENANT_ID,
    betterAuthDbPoolMin,
    betterAuthDbPoolMax,
  };
}

export function getRewardRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RewardRuntimeConfig {
  const rewardIssuer = requiredValue(env.REWARD_ISSUER, "REWARD_ISSUER").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,79}$/.test(rewardIssuer)) throw new Error("INVALID_REWARD_ISSUER");
  if (rewardIssuer.toLowerCase() !== INITIAL_REWARD_ISSUER.toLowerCase()) {
    throw new Error("UNSUPPORTED_INITIAL_REWARD_ISSUER");
  }
  const maxAgeValue = requiredValue(env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS, "AFFILIATE_WEBHOOK_MAX_AGE_SECONDS");
  return {
    rewardIssuer,
    affiliateWebhookMaxAgeSeconds: positiveInteger(maxAgeValue, "AFFILIATE_WEBHOOK_MAX_AGE_SECONDS"),
  };
}
