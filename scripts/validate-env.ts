import { getRuntimeConfig } from "../src/lib/config/runtime";

const config = getRuntimeConfig();
if (process.env.NODE_ENV === "production") {
  for (const name of ["APP_URL", "NEXTAUTH_SECRET", "GIFT_CARD_ENCRYPTION_KEY"] as const)
    if (!process.env[name]) throw new Error(`MISSING_${name}`);
  if ((process.env.NEXTAUTH_SECRET?.length ?? 0) < 32) throw new Error("NEXTAUTH_SECRET_TOO_SHORT");
}
console.log(`Environment contract valid for ${config.databaseMode}`);
