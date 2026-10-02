export interface RuntimeConfig {
  databaseUrl: string;
  appUrl?: string;
  defaultPlatformFeeBps: number;
  minimumRedemptionPaise: number;
  maximumRedemptionPaise: number;
  reconciliationBatchSize: number;
}

function nonNegativeBps(value: string | undefined, fallback: number, name: string) {
  const resolved = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(resolved) || resolved < 0 || resolved > 10_000) throw new Error(`INVALID_${name}`);
  return resolved;
}

function positiveInteger(value: string | undefined, fallback: number, name: string) {
  const resolved = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(resolved) || resolved <= 0) throw new Error(`INVALID_${name}`);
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
  const minimumRedemptionPaise = positiveInteger(env.MINIMUM_REDEMPTION_PAISE, 10_000, "MINIMUM_REDEMPTION_PAISE");
  const maximumRedemptionPaise = positiveInteger(env.MAXIMUM_REDEMPTION_PAISE, 1_000_000, "MAXIMUM_REDEMPTION_PAISE");
  if (minimumRedemptionPaise > maximumRedemptionPaise) throw new Error("INVALID_REDEMPTION_RANGE");
  return {
    databaseUrl: validateDatabaseUrl(env.DATABASE_URL, env.NODE_ENV),
    appUrl: env.APP_URL,
    defaultPlatformFeeBps: nonNegativeBps(env.DEFAULT_PLATFORM_FEE_BPS, 0, "DEFAULT_PLATFORM_FEE_BPS"),
    minimumRedemptionPaise,
    maximumRedemptionPaise,
    reconciliationBatchSize: positiveInteger(env.RECONCILIATION_BATCH_SIZE, 100, "RECONCILIATION_BATCH_SIZE"),
  };
}
