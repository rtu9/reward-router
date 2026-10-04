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
| Host | Azure Static Web Apps (SWA) — East Asia |
| Auth | **SWA built-in authentication via Microsoft Entra ID (Azure AD)**. No auth library in package.json. |
| Linter/Formatter | Biome 2 |
| Test runner | Vitest 4 |
| E2E | Playwright 1.63 |

**No AI dependency. No BetterAuth, NextAuth, or MSAL library. No Prisma.**

---

## 3. Auth — how it actually works

Auth is entirely infrastructure-managed by SWA. The application never issues or validates tokens.

### Flow
1. `staticwebapp.config.json` declares protected routes and allowed roles.
2. When an unauthenticated user hits a protected route, SWA returns 401 — the config overrides this to redirect to `/.auth/login/aad?post_login_redirect_uri=.referrer`.
3. After Entra authenticates the user, SWA injects an `x-ms-client-principal` header (base64-encoded JSON) on every request.

### Application RBAC layer — `src/lib/auth.ts`

- `getPrincipal()` decodes the `x-ms-client-principal` header from Next.js `headers()`.
- `requirePrincipal(role)` throws `AUTHENTICATION_REQUIRED` or `AUTHORIZATION_REQUIRED`.
- AppRole is either `"authenticated"` or `"admin"`.
- There is a **CI-only bridge** that reads `x-ci-client-principal` when `CI=true && NODE_ENV!==production && CI_AUTH_TESTING=true`. Impossible to enable in production.

### Route protection (staticwebapp.config.json)

- `/dashboard*`, `/orders*`, `/redeem*`, `/api/me`, `/api/redeem*` — require `authenticated`
- `/admin*`, `/api/admin*` — require `admin`
- 401 response overridden to redirect to AAD login; 403 rewritten to `/forbidden`

### Admin role assignment
Admin role is granted through the SWA Roles management API — not through the application code.

---

## 4. Database schema summary

All tables are in Azure SQL via Drizzle. Money is stored as integer paise (BIGINT). No floats.

| Table | Purpose |
|---|---|
| `app_users` | Identity record (userId from SWA principal, email) |
| `stores` | Affiliate store catalog (slug, destination URL, network, tracking param, fee bps) |
| `clicks` | Immutable click records with tracking token |
| `affiliate_events` | Raw affiliate network events (idempotent by network+providerEventId) |
| `attribution_claims` | Click-to-order attribution (unique per network+externalOrderKey+componentKey) |
| `merchant_orders` | Merchant orders derived from affiliate events |
| `conversion_components` | Line-item components with commission/reward paise |
| `settlement_evidence` | Append-only network settlement records |
| `reward_ledger_entries` | Append-only double-entry ledger (idempotency key unique) |
| `balance_projections` | Rebuildable balance summary per user (OCC via version field) |
| `reconciliation_cases` | Flagged mismatches for operator review |
| `gift_card_inventory` | AES-256-GCM encrypted gift card codes/PINs |
| `redemptions` | Redemption requests (reserved to delivered lifecycle) |
| `redemption_items` | Gift card to redemption join; unique on giftCardId (prevents reuse) |
| `outbox_messages` | Transactional outbox (leased, idempotent by topic+messageKey) |

---

## 5. Money and financial rules

- All monetary values are integer **paise** (1 INR = 100 paise) stored as SQL BIGINT.
- `src/lib/money.ts` — arithmetic helpers. Never use floats.
- Platform fee: `DEFAULT_PLATFORM_FEE_BPS` env var (basis points, 0–10000).
- Minimum/maximum redemption: `MINIMUM_REDEMPTION_PAISE` / `MAXIMUM_REDEMPTION_PAISE`.
- Financial evidence is append-only. Balance projections are rebuildable from ledger deltas.
- Post-redemption reversals: redeemable debited first; remainder creates explicit debt.
- Unmatched, ambiguous, or unauthenticated affiliate events do NOT change any balance.

---

## 6. Key services (src/lib/)

| File | Responsibility |
|---|---|
| `auth.ts` | SWA principal decoding, `getPrincipal`, `requirePrincipal` |
| `config/runtime.ts` | Runtime config from env vars, boot-time validation |
| `domain.ts` | Pure domain types (no DB imports) |
| `money.ts` | Integer paise arithmetic |
| `account-service.ts` | User upsert on first authenticated request |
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
| `GIFT_CARD_ENCRYPTION_KEY` | Yes | 32-byte hex key for AES-256-GCM gift card encryption. |
| `DEFAULT_PLATFORM_FEE_BPS` | No | Platform fee in basis points (0–10000). Default: 0. |
| `MINIMUM_REDEMPTION_PAISE` | No | Minimum redemption. Default: 10000 (Rs 100). |
| `MAXIMUM_REDEMPTION_PAISE` | No | Maximum redemption. Default: 1000000 (Rs 10000). |
| `RECONCILIATION_BATCH_SIZE` | No | Outbox relay batch size. Default: 100. |
| `APP_URL` | No | Canonical base URL for absolute link generation. |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | No | Azure App Insights telemetry. |
| `CI` | Test only | Enables CI auth bridge when `true`. |
| `CI_AUTH_TESTING` | Test only | Required alongside `CI` for CI auth bridge. |

---

## 12. Infrastructure

| Resource | Details |
|---|---|
| SWA | `reward-router-app`, resource group `reward-router-production`, East Asia |
| Default hostname | `gray-island-042007700.5.azurestaticapps.net` |
| Custom domain | `rewardrouter.riturajbasak.tech` (status: `Validating` — awaiting DNS records at registrar) |
| Azure SQL | Connected via `DATABASE_URL` in SWA app settings |
| App Insights | `reward-router-insights`, Log Analytics: `reward-router-workspace` |
| Branch | `production-hardening-auth-rbac` (tracked by SWA deploy workflow) |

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

## 15. Auth switch option (future)

Current auth (SWA built-in / Entra) is zero-dependency but locks the app to Azure SWA.

If portability is needed, **BetterAuth** is recommended. See `docs/BETTERAUTH-MIGRATION-PROMPT.md` for the complete agent task prompt.
