# Local Agent Handoff

> **Purpose**: Dense context for any agent resuming work on this repository. Eliminates the need to re-read the full doc tree for most tasks. Cross-reference the referenced docs only for deep domain or financial detail.

---

## 1. What this product is

RewardRouter is an affiliate-reward platform. When a user clicks an outbound affiliate link (via `/api/go/[slug]`), a click record and tracking token are persisted to Azure SQL. When the merchant later reports a conversion and commission through the affiliate network's webhook, the commission (minus platform fee) is credited as reward paise to that user's ledger. Once the network settles the commission, the pending credit becomes redeemable. The user can redeem redeemable balance for gift cards drawn from encrypted on-hand inventory.

---

## 2. Stack and dependencies

| Layer | Choice |
|---|---|
| Framework | Next.js 16 App Router |
| Language | TypeScript 7, strict |
| UI | Tailwind CSS 4 + daisyUI 5 |
| ORM | Drizzle ORM (`drizzle-orm` 1.0.0-rc.4, `drizzle-kit` 1.0.0-rc.4) |
| DB driver | `mssql` 12 (node-mssql / TDS) |
| Database | Azure SQL Database (MSSQL) |
| Host | Azure Static Web Apps, region supplied by Terraform operator configuration |
| Auth | **BetterAuth with Microsoft OAuth and Azure SQL-backed sessions**. Application roles live in `app_user_roles`. |
| Linter/Formatter | Biome 2 |
| Test runner | Vitest 4 |
| E2E | Playwright 1.63 |

**No AI dependency. No NextAuth, MSAL, or Prisma. BetterAuth uses the official Kysely MSSQL adapter; Drizzle remains the application schema/query layer.**

---

## 3. Auth — how it actually works

Authentication is application-managed by BetterAuth. Static Web Apps hosts the application but no longer injects identity headers or assigns application roles.

### Flow
1. `/api/auth/[...all]` exposes BetterAuth's handlers.
2. The sign-in page starts Microsoft OAuth through BetterAuth and returns to a same-origin callback path.
3. BetterAuth reads and validates the SQL-backed session cookie on protected requests.
4. `src/proxy.ts` redirects unauthenticated requests to `/sign-in` and checks admin membership in `app_user_roles`.

### Application RBAC layer — `src/lib/auth.ts`

- `getPrincipal()` reads the BetterAuth session from Next.js `headers()` and synchronizes the application account.
- `requirePrincipal(role)` throws `AUTHENTICATION_REQUIRED` or `AUTHORIZATION_REQUIRED`.
- AppRole is either `"authenticated"` or `"admin"`.
- `AppPrincipal` and the `requirePrincipal()` signature are stable application contracts.

### Route protection (`src/proxy.ts`)

- `/dashboard*`, `/orders*`, `/redeem*`, `/api/me`, `/api/redeem*` — require `authenticated`
- `/admin*`, `/api/admin*` — require `admin`
- Unauthenticated page requests redirect to `/sign-in`; API requests receive a non-success response; non-admin pages rewrite to `/forbidden`.

### Admin role assignment
Admin role is granted by an operator with `npm run admin:grant` after the BetterAuth user exists. The source of truth is the application `app_user_roles` table; there is no SWA Roles API dependency.

---

## 4. Database schema summary

All tables are in Azure SQL via Drizzle. Money is stored as integer paise (BIGINT). No floats.

| Table | Purpose |
|---|---|
| `app_users` | Application account record keyed by BetterAuth user ID and email |
| `auth_users` / `auth_accounts` | BetterAuth user and Microsoft provider account records |
| `auth_sessions` / `auth_verifications` | BetterAuth SQL-backed sessions and verification records |
| `stores` | Affiliate store catalog (slug, destination URL, network, tracking param, verified permission, max cashback cap) |
| `clicks` | Immutable click records with tracking token, fee snapshot, and max cashback snapshot |
| `affiliate_events` | Raw affiliate network events (idempotent by network+providerEventId) |
| `attribution_claims` | Click-to-order attribution (unique per network+externalOrderKey+componentKey) |
| `merchant_orders` | Merchant orders derived from affiliate events |
| `conversion_components` | Line-item components with commission/reward paise |
| `settlement_evidence` | Append-only network settlement records with immutable external order/component mapping |
| `reward_ledger_entries` | Append-only double-entry ledger (idempotency key unique) |
| `transaction_events` | Ordered append-only lifecycle journal for clicks, conversions, settlements, ledger entries, inventory, and redemptions |
| `balance_projections` | Rebuildable balance summary per user (OCC via version field) |
| `reconciliation_cases` | Append-only flagged mismatches and non-credit missing-reward claims for operator review; opening events are journaled |
| `gift_card_inventory` | AES-256-GCM encrypted gift card codes/PINs |
| `redemptions` | Redemption requests (reserved to delivered lifecycle) |
| `redemption_items` | Gift card to redemption join; unique on giftCardId (prevents reuse) |
| `outbox_messages` | Transactional outbox (leased, idempotent by topic+messageKey) |

---

## 5. Money and financial rules

- All monetary values are integer **paise** (1 INR = 100 paise) stored as SQL BIGINT.
- `src/lib/money.ts` — arithmetic helpers. Never use floats.
- Platform fee: `DEFAULT_PLATFORM_FEE_BPS` env var (basis points, 0–10000).
- Each enabled store has a positive `maxCashbackPaise` cap. The cap is snapshotted onto every click and limits the aggregate user reward across all conversion components for that tracked merchant order.
- Minimum/maximum redemption: `MINIMUM_REDEMPTION_PAISE` / `MAXIMUM_REDEMPTION_PAISE`.
- Initial redemption issuer: `REWARD_ISSUER=Amazon`. Inventory, availability, and delivery reject other issuers until an explicit product expansion.
- Financial evidence and lifecycle transitions are append-only. `transaction_events` is ordered by its database-generated sequence; balance projections are rebuildable from ledger deltas and redemption/inventory projections are replayable from lifecycle events.
- Post-redemption reversals: redeemable debited first; remainder creates explicit debt.
- Unmatched, ambiguous, or unauthenticated affiliate events do NOT change any balance.

---

## 6. Key services (src/lib/)

| File | Responsibility |
|---|---|
| `auth.ts` | BetterAuth session-to-`AppPrincipal` mapping, `getPrincipal`, `requirePrincipal` |
| `auth-server.ts` | BetterAuth configuration, Microsoft OAuth, and Kysely MSSQL adapter |
| `config/runtime.ts` | Runtime config from env vars, boot-time validation |
| `domain.ts` | Pure domain types (no DB imports) |
| `money.ts` | Integer paise arithmetic |
| `account-service.ts` | User upsert on first authenticated request and DB role lookup |
| `click-service.ts` | Click record creation + outbox row (atomic) |
| `tracking-engine.ts` | Tracking token generation and lookup |
| `attribution-service.ts` | Click-to-order attribution, collision guards |
| `reward-ledger.ts` | Ledger entry writes and balance projection updates (OCC) |
| `gift-card-service.ts` | Inventory management, encrypted code delivery |
| `gift-card-crypto.ts` | AES-256-GCM encryption/decryption for gift card codes |
| `inventory-service.ts` | Gift card inventory reads |
| `reconciliation-service.ts` | Affiliate settlement ingestion and mismatch flagging |
| `outbox-relay.ts` | Stateless polling relay with row-level leasing |

---

## 7. API routes

| Route | Auth | Description |
|---|---|---|
| `GET /api/health` | public | Real DB ping health check |
| `GET /api/ready` | public | Environment config validation |
| `GET /api/me` | authenticated | Principal + reward balance |
| `POST /api/go/[slug]` | public | Records click, returns tracked redirect URL |
| `POST /api/affiliate/events` | HMAC-signed | Affiliate network webhook receiver |
| `POST /api/redeem` | authenticated | Initiates a redemption request |
| `GET /api/admin/stores` | admin | Lists all stores |
| `POST /api/admin/stores` | admin | Upserts a store record |
| `GET /api/admin/inventory` | admin | Lists gift card inventory |
| `POST /api/admin/inventory` | admin | Adds gift cards to inventory |
| `GET /api/admin/reconciliation` | admin | Lists reconciliation cases |
| `POST /api/admin/relay` | admin | Manually triggers outbox relay |

---

## 8. Pages

| Route | Auth | Description |
|---|---|---|
| `/` | public | Homepage with store browsing CTA |
| `/stores` | public | Store listing |
| `/how-it-works` | public | Product explanation |
| `/dashboard` | authenticated | User balance and reward summary |
| `/orders` | authenticated | Order history |
| `/redeem` | authenticated | Gift card redemption UI |
| `/admin` | admin | Store/inventory/reconciliation admin console |
| `/forbidden` | public | 403 error page |

---

## 9. Outbox relay

- Pattern: Eventuate Tram transactional outbox.
- `src/lib/outbox-relay.ts` — stateless relay: polls, leases rows, delivers, marks done.
- `scripts/run-outbox-relay.ts` — standalone runner via `tsx`.
- `.github/workflows/outbox-relay.yml` — 15-minute GitHub Actions cron.
- `POST /api/admin/relay` — on-demand trigger for admin users.
- The relay requires `OUTBOX_DISPATCH_URL`, `OUTBOX_DISPATCH_SECRET`, and `OUTBOX_DISPATCH_TIMEOUT_MS`; it sends signed JSON to that operator-owned endpoint and never treats a log line as delivery.

---

## 10. UI and theme

- DaisyUI 5 themes: `coffee` (default, prefers-dark), `dracula`, `cupcake`, `retro`, `light`, `dark`, `corporate`, `business`
- `src/components/theme-dropdown.tsx` — switcher with CSS color swatches (no emojis). Persists to `localStorage`, prevents FOUC via inline script in `layout.tsx`.
- Font: Inter (Google Fonts).
- **Zero emoji policy enforced**: No emojis in application code, components, or copy. Use SVG icons or CSS indicators.

---

## 11. Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | MSSQL connection string. Must include `Encrypt=true`. Must NOT include `TrustServerCertificate=true` in production. |
| `GIFT_CARD_ENCRYPTION_KEY` | Yes | Base64-encoded 32-byte key for AES-256-GCM gift card encryption. |
| `DEFAULT_PLATFORM_FEE_BPS` | Yes | Platform fee in basis points (0–10000). |
| `MINIMUM_REDEMPTION_PAISE` | Yes | Minimum redemption amount. |
| `MAXIMUM_REDEMPTION_PAISE` | Yes | Maximum redemption amount. |
| `RECONCILIATION_BATCH_SIZE` | Yes | Maximum settlement reconciliation batch size. |
| `ACCOUNT_HISTORY_LIMIT` | Yes | Maximum account order history returned per request. |
| `MAX_REQUEST_BODY_BYTES` | Yes | Maximum accepted request body size. |
| `RELAY_BATCH_SIZE` | Yes | Maximum outbox messages leased by one relay run. |
| `OUTBOX_LEASE_DURATION_SECONDS` | Yes | Outbox lease duration. |
| `OUTBOX_MAX_ATTEMPTS` | Yes | Maximum outbox attempts before dead-lettering. |
| `OUTBOX_BACKOFF_MULTIPLIER_SECONDS` | Yes | Retry backoff multiplier for outbox delivery. |
| `OUTBOX_DISPATCH_URL` | Required to run a relay | Operator-owned HTTPS outbox consumer endpoint. |
| `OUTBOX_DISPATCH_SECRET` | Required to run a relay | HMAC secret for the outbox consumer. |
| `OUTBOX_DISPATCH_TIMEOUT_MS` | Required to run a relay | Request timeout for the outbox consumer. |
| `APP_URL` | Yes | Canonical HTTPS base URL for BetterAuth callbacks and absolute link generation. |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign BetterAuth sessions. Store only in the deployment secret store. |
| `MICROSOFT_CLIENT_ID` | Yes | Microsoft Entra application client ID. |
| `MICROSOFT_CLIENT_SECRET` | Yes | Microsoft Entra application secret. |
| `MICROSOFT_TENANT_ID` | No | Optional tenant restriction for Microsoft OAuth. |
| `BETTER_AUTH_DB_POOL_MIN` | Yes | BetterAuth MSSQL pool minimum, operator-configured. |
| `BETTER_AUTH_DB_POOL_MAX` | Yes | BetterAuth MSSQL pool maximum, operator-configured. |
| `REWARD_ISSUER` | Yes | Initial gift-card issuer; set to `Amazon`. |
| `AFFILIATE_WEBHOOK_MAX_AGE_SECONDS` | Yes | Maximum accepted age for signed affiliate webhooks. |
| `AFFILIATE_WEBHOOK_SECRET_<NETWORK>` | When a network is enabled | HMAC secret for the normalized provider network name. |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | No | Azure App Insights telemetry. |
| `CI` | Test only | Enables ephemeral Compose database preparation. |
| `CI_SQL_MASTER_URL` | Test only | Ephemeral Compose SQL master connection used to create the test database. |
| `CI_SQL_SERVER_HOST` | Test only | Expected SQL host for the test database preparation guard. |
| `CI_SQL_SERVER_PORT` | Test only | Expected SQL port for the test database preparation guard; Compose uses SQL Server's internal port. |

---

## 12. Infrastructure

| Resource | Details |
|---|---|
| Terraform | Canonical source under `infra/terraform`; existing Azure resources must be imported before apply |
| SWA | Provisioned by `azurerm_static_web_app`; Terraform app settings contain BetterAuth, reward, and affiliate configuration |
| Azure SQL | Provisioned by `azurerm_mssql_server`/`azurerm_mssql_database`; connected via `DATABASE_URL` |
| Floci-az | Optional local ARM/Terraform compatibility module under `infra/terraform/floci`; Static Web Apps is not claimed as emulated |
| App Insights | Terraform-managed names and workspace supplied by operator configuration |
| Branch | `master` (tracked by the SWA deploy workflow) |

---

## 13. CI / Quality gates

**All must pass before any `git push`:**

```
npm run check       # Biome lint + format — 0 errors, 0 warnings
npm run typecheck   # strict tsc --noEmit
npm test            # Vitest unit/domain tests
npm run build       # Next.js production build
```

GitHub Actions workflows: `ci.yml`, `deploy.yml`, `codeql.yml`, `outbox-relay.yml`.

---

## 14. What is NOT done (external blockers only)

1. **DNS records** — must be added at registrar for `rewardrouter.riturajbasak.tech`. Records are in `DNS_RECORDS.md` (gitignored/untracked).
2. **Affiliate network credentials** — no live API keys. Real click tracking requires merchant agreements and tracking parameters per store.
3. **Gift card inventory** — admin UI exists; must be seeded with real encrypted gift cards by the operator.
4. **Per-store merchant terms** — `incentivePermissionVerifiedAt` must be confirmed per store before enabling.

---

## 15. Runtime parity environment

Local and CI runtime checks use `compose.yaml`, which starts Floci Azure, SQL Server 2022, and the production-built app container. The app container prepares the ephemeral database, applies Drizzle migrations, and serves on the configured app port. Playwright receives `REWARD_ROUTER_BASE_URL` and never starts a standalone Next.js process. Terraform does not replace this runtime parity path.

The Compose file requires operator-provided values for SQL, BetterAuth, Microsoft OAuth, encryption, URL, pool, fee, and port settings. `MSSQL_PORT`, `FLOCI_AZ_PORT`, and `APP_PORT` may be remapped on the host without changing the internal service ports. It contains no runtime secrets or dummy business records.
