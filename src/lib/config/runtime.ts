export type DatabaseMode = "memory" | "cosmos";

export interface RuntimeConfig {
  databaseMode: DatabaseMode;
  cosmosEndpoint?: string;
  cosmosKey?: string;
  cosmosDatabaseName?: string;
  cosmosContainerName?: string;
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
export function getRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const databaseMode = (env.DATABASE_MODE ?? "memory") as DatabaseMode;
  if (databaseMode !== "memory" && databaseMode !== "cosmos") throw new Error("INVALID_DATABASE_MODE");
  if (env.NODE_ENV === "production" && databaseMode !== "cosmos") throw new Error("DATABASE_MODE_MUST_BE_COSMOS");
  if (databaseMode === "cosmos")
    for (const name of ["COSMOS_ENDPOINT", "COSMOS_KEY", "COSMOS_DATABASE_NAME", "COSMOS_CONTAINER_NAME"] as const)
      if (!env[name]) throw new Error(`MISSING_${name}`);
  const minimumRedemptionPaise = positiveInteger(env.MINIMUM_REDEMPTION_PAISE, 10_000, "MINIMUM_REDEMPTION_PAISE");
  const maximumRedemptionPaise = positiveInteger(env.MAXIMUM_REDEMPTION_PAISE, 1_000_000, "MAXIMUM_REDEMPTION_PAISE");
  if (minimumRedemptionPaise > maximumRedemptionPaise) throw new Error("INVALID_REDEMPTION_RANGE");
  return {
    databaseMode,
    cosmosEndpoint: env.COSMOS_ENDPOINT,
    cosmosKey: env.COSMOS_KEY,
    cosmosDatabaseName: env.COSMOS_DATABASE_NAME,
    cosmosContainerName: env.COSMOS_CONTAINER_NAME,
    appUrl: env.APP_URL,
    defaultPlatformFeeBps: nonNegativeBps(env.DEFAULT_PLATFORM_FEE_BPS, 0, "DEFAULT_PLATFORM_FEE_BPS"),
    minimumRedemptionPaise,
    maximumRedemptionPaise,
    reconciliationBatchSize: positiveInteger(env.RECONCILIATION_BATCH_SIZE, 100, "RECONCILIATION_BATCH_SIZE"),
  };
}
