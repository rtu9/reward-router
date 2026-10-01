import { describe, expect, it } from "vitest";
import { getRuntimeConfig } from "@/lib/config/runtime";

const sqlUrl =
  "sqlserver://localhost:1433;database=reward_router_ci;user=sa;password=CiSql2026!Strong;encrypt=true;trustServerCertificate=true;schema=dbo";

describe("runtime configuration", () => {
  it("requires a SQL Server database URL", () => {
    expect(() => getRuntimeConfig({ NODE_ENV: "test" })).toThrow("MISSING_DATABASE_URL");
    expect(() => getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: "postgresql://localhost/test" })).toThrow(
      "DATABASE_URL_MUST_USE_SQLSERVER",
    );
  });

  it("accepts SQL Server for non-production test execution", () => {
    expect(getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: sqlUrl })).toMatchObject({
      databaseUrl: sqlUrl,
      defaultPlatformFeeBps: 0,
      minimumRedemptionPaise: 10_000,
      maximumRedemptionPaise: 1_000_000,
    });
  });

  it("rejects production SQL connections that bypass certificate validation", () => {
    expect(() => getRuntimeConfig({ NODE_ENV: "production", DATABASE_URL: sqlUrl })).toThrow(
      "PRODUCTION_DATABASE_MUST_VALIDATE_TLS",
    );
  });

  it("parses runtime-tunable settings", () => {
    expect(
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_URL: sqlUrl,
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
      getRuntimeConfig({ NODE_ENV: "test", DATABASE_URL: sqlUrl, DEFAULT_PLATFORM_FEE_BPS: "10001" }),
    ).toThrow("INVALID_DEFAULT_PLATFORM_FEE_BPS");
    expect(() =>
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_URL: sqlUrl,
        MINIMUM_REDEMPTION_PAISE: "50000",
        MAXIMUM_REDEMPTION_PAISE: "10000",
      }),
    ).toThrow("INVALID_REDEMPTION_RANGE");
  });
});
