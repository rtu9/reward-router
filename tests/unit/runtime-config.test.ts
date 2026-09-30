import { describe, expect, it } from "vitest";
import { getRuntimeConfig } from "@/lib/config/runtime";

describe("runtime configuration", () => {
  it("allows explicit memory mode outside production", () => {
    expect(getRuntimeConfig({ NODE_ENV: "test", DATABASE_MODE: "memory" })).toMatchObject({
      databaseMode: "memory",
      defaultPlatformFeeBps: 0,
      minimumRedemptionPaise: 10_000,
      maximumRedemptionPaise: 1_000_000,
    });
  });
  it("fails closed when production attempts memory mode", () => {
    expect(() => getRuntimeConfig({ NODE_ENV: "production", DATABASE_MODE: "memory" })).toThrow(
      "DATABASE_MODE_MUST_BE_COSMOS",
    );
  });
  it("requires complete Cosmos configuration", () => {
    expect(() => getRuntimeConfig({ NODE_ENV: "production", DATABASE_MODE: "cosmos" })).toThrow(
      "MISSING_COSMOS_ENDPOINT",
    );
  });
  it("parses runtime-tunable settings without module initialization caching", () => {
    expect(
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_MODE: "memory",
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
      getRuntimeConfig({ NODE_ENV: "test", DATABASE_MODE: "memory", DEFAULT_PLATFORM_FEE_BPS: "10001" }),
    ).toThrow("INVALID_DEFAULT_PLATFORM_FEE_BPS");
    expect(() =>
      getRuntimeConfig({
        NODE_ENV: "test",
        DATABASE_MODE: "memory",
        MINIMUM_REDEMPTION_PAISE: "50000",
        MAXIMUM_REDEMPTION_PAISE: "10000",
      }),
    ).toThrow("INVALID_REDEMPTION_RANGE");
  });
});
