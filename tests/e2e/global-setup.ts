import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { kyselyAdapter } from "@better-auth/kysely-adapter";
import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db/client";
import { appUserRoles, appUsers, authAccounts, authSessions, authUsers, balanceProjections } from "@/db/schema";
import { ensurePrincipalAccount } from "@/lib/account-service";
import { createBetterAuthDatabase } from "@/lib/auth-server";

const baseURL = process.env.APP_URL;
const secret = process.env.BETTER_AUTH_SECRET;
if (process.env.CI !== "true") throw new Error("E2E_AUTH_SEED_REQUIRES_CI");
if (process.env.NODE_ENV === "production") throw new Error("E2E_AUTH_SEED_FORBIDDEN_IN_PRODUCTION");
if (!baseURL) throw new Error("MISSING_APP_URL");
if (!secret) throw new Error("MISSING_BETTER_AUTH_SECRET");

const runId = randomUUID();
const password = randomBytes(32).toString("base64url");
const users = [
  { email: `e2e-user-${runId}@reward-router.invalid`, name: `e2e-user-${runId}`, admin: false },
  { email: `e2e-admin-${runId}@reward-router.invalid`, name: `e2e-admin-${runId}`, admin: true },
];

const testAuth = betterAuth({
  account: { modelName: "auth_accounts" },
  baseURL,
  database: kyselyAdapter(createBetterAuthDatabase(), { transaction: true, type: "mssql" }),
  emailAndPassword: { enabled: true },
  secret,
  session: { modelName: "auth_sessions" },
  user: { modelName: "auth_users" },
  verification: { modelName: "auth_verifications" },
});

async function authRequest(path: string, body: Record<string, string>) {
  const response = await testAuth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method: "POST",
    }),
  );
  if (!response.ok) throw new Error(`BETTER_AUTH_TEST_REQUEST_FAILED_${path.toUpperCase()}`);
  return response;
}

function sessionCookie(response: Response) {
  const setCookie = response.headers.get("set-cookie") ?? "";
  const value = setCookie.match(/(?:^|,\s*)better-auth\.session_token=([^;]+)/)?.[1];
  if (!value) throw new Error("BETTER_AUTH_TEST_SESSION_COOKIE_MISSING");
  return value;
}

async function createTestUser(user: (typeof users)[number]) {
  const signUpResponse = await authRequest("sign-up/email", { email: user.email, name: user.name, password });
  const created = (await signUpResponse.json()) as { user?: { id?: string } };
  const userId = created.user?.id;
  if (!userId) throw new Error("BETTER_AUTH_TEST_USER_MISSING");

  await ensurePrincipalAccount({ email: user.email, roles: ["authenticated"], userId });
  if (user.admin) {
    const db = await getDb();
    await db.insert(appUserRoles).values({ role: "admin", userId });
  }

  const signInResponse = await authRequest("sign-in/email", { email: user.email, password });
  return { cookie: sessionCookie(signInResponse), id: userId };
}

const createdUsers = await Promise.all(users.map(createTestUser));
await mkdir("test-results", { recursive: true });
const parsedBaseURL = new URL(baseURL);
const createdUser = createdUsers[0];
const createdAdmin = createdUsers[1];
if (!createdUser || !createdAdmin) throw new Error("BETTER_AUTH_TEST_USERS_MISSING");
const state = (cookie: string) =>
  JSON.stringify(
    {
      cookies: [
        {
          domain: parsedBaseURL.hostname,
          httpOnly: true,
          name: "better-auth.session_token",
          path: "/",
          secure: parsedBaseURL.protocol === "https:",
          value: cookie,
        },
      ],
      origins: [],
    },
    null,
    2,
  );
await writeFile("test-results/auth-user.json", state(createdUser.cookie));
await writeFile("test-results/auth-admin.json", state(createdAdmin.cookie));

export default async function globalSetup() {
  return async () => {
    const db = await getDb();
    for (const created of createdUsers) {
      await db.delete(authSessions).where(eq(authSessions.userId, created.id));
      await db.delete(authAccounts).where(eq(authAccounts.userId, created.id));
      await db.delete(appUserRoles).where(eq(appUserRoles.userId, created.id));
      await db.delete(balanceProjections).where(eq(balanceProjections.userId, created.id));
      await db.delete(appUsers).where(eq(appUsers.id, created.id));
      await db.delete(authUsers).where(eq(authUsers.id, created.id));
    }
    await closeDb();
    await createBetterAuthDatabase().destroy();
  };
}
