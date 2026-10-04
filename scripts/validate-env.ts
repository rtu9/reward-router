import { getBetterAuthRuntimeConfig, getRewardRuntimeConfig, getRuntimeConfig } from "../src/lib/config/runtime";

getRuntimeConfig();
getBetterAuthRuntimeConfig();
getRewardRuntimeConfig();
if (process.env.NODE_ENV === "production") {
  for (const name of ["APP_URL", "GIFT_CARD_ENCRYPTION_KEY"] as const) {
    if (!process.env[name]) throw new Error(`MISSING_${name}`);
  }
}
console.log("Environment contract valid for Azure SQL + BetterAuth");
