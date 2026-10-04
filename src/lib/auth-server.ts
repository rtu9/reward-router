import { kyselyAdapter } from "@better-auth/kysely-adapter";
import { betterAuth } from "better-auth";
import { Kysely, MssqlDialect } from "kysely";
import type { config as MssqlConfig } from "mssql";
import mssql from "mssql";
import * as Tarn from "tarn";
import * as Tedious from "tedious";
import { ensurePrincipalAccount } from "@/lib/account-service";
import { getBetterAuthRuntimeConfig, getRuntimeConfig } from "@/lib/config/runtime";

type AuthDatabase = Kysely<Record<string, unknown>>;
type AuthInstance = ReturnType<typeof createAuthInstance>;
let database: AuthDatabase | undefined;
let authInstance: AuthInstance | undefined;

function createMssqlDialect(databaseUrl: string, poolMin: number, poolMax: number) {
  const parsed = (new mssql.ConnectionPool(databaseUrl) as unknown as { config: MssqlConfig }).config;
  if (!parsed.user || !parsed.password || !parsed.database) throw new Error("DATABASE_URL_REQUIRES_SQL_AUTHENTICATION");
  if (parsed.options?.encrypt !== true) throw new Error("DATABASE_URL_MUST_ENABLE_TLS");

  return new MssqlDialect({
    tarn: {
      ...Tarn,
      options: { min: poolMin, max: poolMax },
    },
    tedious: {
      ...Tedious,
      connectionFactory: () =>
        new Tedious.Connection({
          authentication: {
            options: { password: parsed.password, userName: parsed.user },
            type: "default",
          },
          options: {
            connectTimeout: parsed.connectionTimeout,
            database: parsed.database,
            encrypt: parsed.options?.encrypt,
            port: parsed.port,
            trustServerCertificate: parsed.options?.trustServerCertificate,
          },
          server: parsed.server,
        }),
    },
  });
}

export function createBetterAuthDatabase(env: NodeJS.ProcessEnv = process.env) {
  if (database) return database;
  const runtime = getRuntimeConfig(env);
  const poolMin = Number(env.BETTER_AUTH_DB_POOL_MIN);
  const poolMax = Number(env.BETTER_AUTH_DB_POOL_MAX);
  if (!Number.isSafeInteger(poolMin) || poolMin < 0) throw new Error("INVALID_BETTER_AUTH_DB_POOL_MIN");
  if (!Number.isSafeInteger(poolMax) || poolMax <= 0) throw new Error("INVALID_BETTER_AUTH_DB_POOL_MAX");
  if (poolMin > poolMax) throw new Error("INVALID_BETTER_AUTH_DB_POOL_RANGE");
  database = new Kysely({ dialect: createMssqlDialect(runtime.databaseUrl, poolMin, poolMax) });
  return database;
}

function createAuthInstance() {
  const runtime = getBetterAuthRuntimeConfig();
  const authDatabase = createBetterAuthDatabase();
  return betterAuth({
    account: { modelName: "auth_accounts" },
    baseURL: runtime.appUrl,
    database: kyselyAdapter(authDatabase, { transaction: true, type: "mssql" }),
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await ensurePrincipalAccount({ email: user.email, roles: ["authenticated"], userId: user.id });
          },
        },
        update: {
          after: async (user) => {
            await ensurePrincipalAccount({ email: user.email, roles: ["authenticated"], userId: user.id });
          },
        },
      },
    },
    secret: runtime.betterAuthSecret,
    session: { modelName: "auth_sessions" },
    trustedOrigins: [runtime.appUrl],
    socialProviders: {
      microsoft: {
        clientId: runtime.microsoftClientId,
        clientSecret: runtime.microsoftClientSecret,
        tenantId: runtime.microsoftTenantId,
      },
    },
    user: { modelName: "auth_users" },
    verification: { modelName: "auth_verifications" },
  });
}

export function getAuth(): AuthInstance {
  authInstance ??= createAuthInstance();
  return authInstance;
}

export const auth = new Proxy({} as AuthInstance, {
  get(_target, property) {
    return Reflect.get(getAuth(), property);
  },
});
