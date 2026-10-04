# BetterAuth Migration — Agent Task Prompt

> This document is the self-contained prompt to hand to an agent to perform the BetterAuth migration. It contains all required context; do not rely on any other document being read first.

---

## Background

RewardRouter currently uses **Azure Static Web Apps (SWA) built-in authentication** via Microsoft Entra ID. Auth is entirely infrastructure-managed:

- `staticwebapp.config.json` defines route guards and role requirements.
- SWA injects `x-ms-client-principal` (base64 JSON) on every request after the user authenticates.
- `src/lib/auth.ts` decodes that header to produce an `AppPrincipal { userId, email, roles }`.
- `requirePrincipal(role)` throws `AUTHENTICATION_REQUIRED` or `AUTHORIZATION_REQUIRED` if not met.
- Admin role (`"admin"`) is assigned externally via the SWA Roles API.
- There is no auth library in `package.json`.

**Why switch**: SWA built-in auth locks deployment to Azure SWA. BetterAuth makes the app host-agnostic.

---

## Objective

Replace SWA built-in auth with **BetterAuth** (`better-auth` npm package) while:

1. Keeping Microsoft (Entra/Azure AD) as a login provider.
2. Preserving the existing `AppPrincipal` interface and `requirePrincipal(role)` contract — all callers must remain unchanged.
3. Storing BetterAuth sessions in the existing **Azure SQL** database via Drizzle (MSSQL adapter).
4. Replacing the `staticwebapp.config.json` route guards with Next.js `middleware.ts`.
5. Keeping the admin role concept — admin membership must be stored in the application DB, not in the SWA portal.
6. All existing quality gates must continue to pass: `npm run check`, `npm run typecheck`, `npm test`, `npm run build`.

---

## Required reading before starting

Read these files in the repo root first:

- `AGENTS.md` — agent workflow and zero-fallback contract
- `docs/LOCAL-AGENT-HANDOFF.md` — full architecture context (start here, avoids re-reading all docs)
- `docs/NO-FALLBACKS.md` — financial and auth safety rules
- `src/lib/auth.ts` — current auth implementation to replace
- `staticwebapp.config.json` — current route protection rules to migrate
- `src/db/schema.ts` — existing Drizzle schema (add BetterAuth tables to this file)
- `src/lib/config/runtime.ts` — env var validation pattern to follow

---

## Migration steps

### Step 1 — Install BetterAuth

```bash
npm install better-auth
```

Verify the installed version supports:
- `drizzle` adapter
- `mssql` / SQL Server via Drizzle
- Microsoft (Entra/Azure AD) OAuth provider

Do not install `@auth/drizzle-adapter` (that is for Auth.js, not BetterAuth).

---

### Step 2 — Add BetterAuth tables to the Drizzle schema

BetterAuth requires its own session/account/user/verification tables. Add them to `src/db/schema.ts` following the pattern of existing tables (use `mssqlTable`, `nvarchar`, `datetime2`, same naming conventions). Generate and apply a Drizzle migration:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

Check the migration SQL into the `drizzle/` directory.

---

### Step 3 — Create BetterAuth server config

Create `src/lib/auth-server.ts`:

```typescript
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@/db/client";

export const auth = betterAuth({
  database: drizzleAdapter(await getDb(), { provider: "mssql" }),
  socialProviders: {
    microsoft: {
      clientId: process.env.MICROSOFT_CLIENT_ID!,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
      tenantId: process.env.MICROSOFT_TENANT_ID, // optional: restrict to one tenant
    },
  },
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.APP_URL!,
});
```

Boot-time validate all four env vars (`MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, `APP_URL`) using the same `validateEnvironment()` pattern as `src/lib/config/runtime.ts`.

---

### Step 4 — Add the BetterAuth API route handler

Create `src/app/api/auth/[...all]/route.ts`:

```typescript
import { auth } from "@/lib/auth-server";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

This replaces the SWA `/.auth/login/aad` and `/.auth/logout` endpoints.

---

### Step 5 — Replace `src/lib/auth.ts`

Rewrite `src/lib/auth.ts` to read the BetterAuth session instead of the `x-ms-client-principal` header. The exported `AppPrincipal` interface, `AppRole` type, `getPrincipal()`, and `requirePrincipal()` signatures must remain identical — all callers depend on them.

```typescript
import { auth } from "@/lib/auth-server";
import { headers } from "next/headers";

export type AppRole = "authenticated" | "admin";
export interface AppPrincipal { userId: string; email: string; roles: AppRole[]; }

export async function getPrincipal(): Promise<AppPrincipal | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  // Look up admin status from your DB (add an `is_admin` column to app_users or a separate role table)
  const roles: AppRole[] = ["authenticated"];
  if (/* user is admin from DB */) roles.push("admin");
  return { userId: session.user.id, email: session.user.email, roles };
}

export async function requirePrincipal(role: AppRole = "authenticated") {
  const principal = await getPrincipal();
  if (!principal) throw new Error("AUTHENTICATION_REQUIRED");
  if (!principal.roles.includes(role)) throw new Error("AUTHORIZATION_REQUIRED");
  return principal;
}
```

Remove the CI-only bridge (`x-ci-client-principal`) from `getPrincipal()`. The CI Playwright tests must authenticate through the real BetterAuth flow using a test Microsoft account, or use the BetterAuth test helper if available.

---

### Step 6 — Add admin role storage to the DB schema

Add an `is_admin` boolean column (or a separate `app_user_roles` table) to track admin membership in `app_users`. Seed the initial admin account in a Drizzle migration. Remove reliance on the SWA Roles API.

---

### Step 7 — Create Next.js middleware

Create `src/middleware.ts` to replace `staticwebapp.config.json` route guards:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth-server";

const AUTHENTICATED_PREFIXES = ["/dashboard", "/orders", "/redeem", "/api/me", "/api/redeem"];
const ADMIN_PREFIXES = ["/admin", "/api/admin"];

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  if (ADMIN_PREFIXES.some((p) => path.startsWith(p))) {
    if (!session?.user) return NextResponse.redirect(new URL("/api/auth/signin/microsoft", request.url));
    // Check admin role from DB — reject with 403 if not admin
  }
  if (AUTHENTICATED_PREFIXES.some((p) => path.startsWith(p))) {
    if (!session?.user) return NextResponse.redirect(new URL("/api/auth/signin/microsoft", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/orders/:path*", "/redeem/:path*", "/api/me", "/api/redeem/:path*", "/admin/:path*", "/api/admin/:path*"],
};
```

---

### Step 8 — Update staticwebapp.config.json

Remove all `routes` auth rules from `staticwebapp.config.json` (middleware now handles them). Keep only `globalHeaders` and `platform` sections.

---

### Step 9 — Update env var validation

Add to `src/lib/config/runtime.ts` (or a new boot validator):

```
MICROSOFT_CLIENT_ID
MICROSOFT_CLIENT_SECRET
BETTER_AUTH_SECRET
APP_URL
```

Add these to SWA app settings via `az staticwebapp appsettings set`.

---

### Step 10 — Register Entra application

In Azure Portal or `az ad app create`:
- Redirect URI: `https://rewardrouter.riturajbasak.tech/api/auth/callback/microsoft`
- Also add localhost equivalent for dev: `http://localhost:3000/api/auth/callback/microsoft`
- Copy Application (client) ID and Directory (tenant) ID
- Create a client secret

---

## Validation checklist (all must pass before pushing)

- [ ] `npm run check` — 0 errors
- [ ] `npm run typecheck` — 0 errors
- [ ] `npm test` — 0 failures (update any auth-related unit test fixtures)
- [ ] `npm run build` — clean production build
- [ ] Local: unauthenticated visit to `/dashboard` redirects to Microsoft login
- [ ] Local: after login, `/dashboard` renders with real user data
- [ ] Local: non-admin user gets 403 on `/admin`
- [ ] Local: admin user (flagged in DB) can access `/admin`
- [ ] `/api/health` still returns 200 with real DB connection
- [ ] `/.auth/me` and `/.auth/login/aad` are no longer relied upon (can be removed from any nav links)
- [ ] No emojis introduced anywhere
- [ ] All existing financial and domain unit tests still pass without modification

---

## What NOT to do

- Do not introduce dummy sessions, mock users, or fake admin checks.
- Do not hardcode client ID, secret, or tenant ID in source code.
- Do not use `TrustServerCertificate=true` in production DB URL.
- Do not remove the `x-ms-client-principal` path without adding the BetterAuth session path first (keep the app working throughout).
- Do not push until all local gates pass.
