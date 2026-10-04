import { describe, expect, it } from "vitest";
import { getRewardRuntimeConfig, getRuntimeConfig } from "@/lib/config/runtime";

const sqlUrl =
  "Server=127.0.0.1,1433;Database=reward_router_ci;User Id=sa;Password=CiSql2026!Strong;Encrypt=true;TrustServerCertificate=true";
const productionSqlUrl =
  "Server=reward-router.database.windows.net,1433;Database=reward-router;User Id=app;Password=secret;Encrypt=true;TrustServerCertificate=false";
const requiredRuntimeSettings = {
  DEFAULT_PLATFORM_FEE_BPS: "0",
  MINIMUM_REDEMPTION_PAISE: "10000",
  MAXIMUM_REDEMPTION_PAISE: "1000000",
  RECONCILIATION_BATCH_SIZE: "100",
  ACCOUNT_HISTORY_LIMIT: "100",
  MAX_REQUEST_BODY_BYTES: "256000",
  RELAY_BATCH_SIZE: "50",
  OUTBOX_LEASE_DURATION_SECONDS: "30",
  OUTBOX_MAX_ATTEMPTS: "5",
  OUTBOX_BACKOFF_MULTIPLIER_SECONDS: "5",
};

describe("runtime configuration", () => {
  it("requires an MSSQL connection string with TLS", () => {
    expect(() => getRuntimeConfig({ NODE_ENV: "test" })).toThrow("MISSING_DATABASE_URL");
    expect(() => getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: "postgresql://localhost/test" })).toThrow(
      "DATABASE_URL_MUST_BE_MSSQL_CONNECTION_STRING",
    );
    expect(() =>
      getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: "Server=localhost;Database=test;Encrypt=false" }),
    ).toThrow("DATABASE_URL_MUST_ENABLE_TLS");
  });

  it("accepts SQL Server for test execution and validates production TLS", () => {
    expect(getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: sqlUrl, ...requiredRuntimeSettings })).toMatchObject({
      databaseUrl: sqlUrl,
      defaultPlatformFeeBps: 0,
      minimumRedemptionPaise: 10_000,
      maximumRedemptionPaise: 1_000_000,
      accountHistoryLimit: 100,
      maxRequestBodyBytes: 256_000,
      outboxBatchSize: 50,
    });
    expect(() =>
      getRuntimeConfig({ NODE_ENV: "production", DATABASE_URL: sqlUrl, ...requiredRuntimeSettings }),
    ).toThrow("PRODUCTION_DATABASE_MUST_VALIDATE_TLS");
    expect(
      getRuntimeConfig({ NODE_ENV: "production", DATABASE_URL: productionSqlUrl, ...requiredRuntimeSettings })
        .databaseUrl,
    ).toBe(productionSqlUrl);
  });

  it("parses runtime-tunable settings", () => {
    expect(
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_URL: sqlUrl,
        ...requiredRuntimeSettings,
        MINIMUM_REDEMPTION_PAISE: "2500",
        MAXIMUM_REDEMPTION_PAISE: "250000",
        DEFAULT_PLATFORM_FEE_BPS: "750",
        RECONCILIATION_BATCH_SIZE: "25",
      }),
    ).toMatchObject({
      minimumRedemptionPaise: 2500,
      maximumRedemptionPaise: 250000,
      defaultPlatformFeeBps: 750,
      reconciliationBatchSize: 25,
    });
  });

  it("rejects invalid reward and redemption configuration", () => {
    expect(() =>
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_URL: sqlUrl,
        ...requiredRuntimeSettings,
        DEFAULT_PLATFORM_FEE_BPS: "10001",
      }),
    ).toThrow("INVALID_DEFAULT_PLATFORM_FEE_BPS");
    expect(() =>
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_URL: sqlUrl,
        ...requiredRuntimeSettings,
        MINIMUM_REDEMPTION_PAISE: "50000",
        MAXIMUM_REDEMPTION_PAISE: "10000",
      }),
    ).toThrow("INVALID_REDEMPTION_RANGE");
  });

  it("requires the configured reward issuer and webhook replay window", () => {
    expect(() => getRewardRuntimeConfig({ NODE_ENV: "test" })).toThrow("MISSING_REWARD_ISSUER");
    expect(() =>
      getRewardRuntimeConfig({
        NODE_ENV: "test",
        REWARD_ISSUER: "Amazon",
        AFFILIATE_WEBHOOK_MAX_AGE_SECONDS: "0",
      }),
    ).toThrow("INVALID_AFFILIATE_WEBHOOK_MAX_AGE_SECONDS");
    expect(
      getRewardRuntimeConfig({
        NODE_ENV: "test",
        REWARD_ISSUER: "Amazon",
        AFFILIATE_WEBHOOK_MAX_AGE_SECONDS: "300",
      }),
    ).toEqual({ rewardIssuer: "Amazon", affiliateWebhookMaxAgeSeconds: 300 });
    expect(() =>
      getRewardRuntimeConfig({
        NODE_ENV: "test",
        REWARD_ISSUER: "Flipkart",
        AFFILIATE_WEBHOOK_MAX_AGE_SECONDS: "300",
      }),
    ).toThrow("UNSUPPORTED_INITIAL_REWARD_ISSUER");
  });
});
