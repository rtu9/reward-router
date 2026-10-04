# Security

## Authentication and authorization
Production authentication uses BetterAuth with Microsoft OAuth. BetterAuth persists users, provider accounts, sessions, and verification records in Azure SQL; `src/proxy.ts` and `src/lib/auth.ts` enforce authenticated access and read the application admin role from `app_user_roles`. Static Web Apps hosts the application but does not assign application roles or inject client-principal headers.

There is no development-login account, hardcoded user, runtime seed user, or fallback authentication provider. Playwright creates random test-only BetterAuth users and sessions in the ephemeral Compose database; this setup is not part of the application runtime and is cleaned up after the run.

## Database and messaging
Production SQL uses TLS certificate validation. Connection strings are server-only secrets. Drizzle/node-mssql share a process pool rather than creating a connection for each request. The transactional outbox and append-only transaction journal store only minimum event payload and never store gift-card plaintext, PINs, ciphertext, bank details, or provider secrets. Settlement evidence includes the immutable external order/component mapping, and reconciliation-case openings are journaled without creating credit. Consumers are idempotent and leased delivery tolerates worker restarts.

## Other requirements
Secrets belong only in deployment secret stores. Authenticated mutations require same-origin protection and bounded request bodies. Affiliate ingestion must authenticate the network and enforce replay/idempotency protection. Issuer codes/PINs use AES-256-GCM encryption and never appear in logs, list endpoints, analytics, or browser payloads before delivery. CI permissions remain least privilege; dependency audit and CodeQL are mandatory; production persistence fails closed.

## 2026-10-04 audit evidence

- The Next proxy configuration now exports the recognized `config` matcher. The production build reports `Proxy (Middleware)` and includes the authenticated/admin matchers.
- BetterAuth is restricted to the configured `APP_URL` trusted origin. Authenticated mutation routes require a matching `Origin` or same-origin `Referer`; the signed affiliate webhook remains a separate HMAC-authenticated integration boundary.
- Request bodies are read with a byte-counted stream, and paise inputs are bounded to the SQL `bigint` range before database writes. Oversized or malformed values fail with a client error.
- Store destinations must be valid HTTPS URLs without embedded credentials. Outbox failure text is sanitized before persistence. Static Web Apps receives anti-clickjacking and object/base-URI security headers; Next no longer advertises its framework header.
- `npm audit --audit-level=moderate` and `npm audit --omit=dev --audit-level=high` both reported zero vulnerabilities. The repository scan found no runtime mock-auth path, fixed affiliate-share claim, or committed secret pattern.

The read-only Chrome smoke test on `https://rewardrouter.riturajbasak.tech` reached the public homepage, store catalog, how-it-works page, health endpoint, and readiness endpoint. The deployed protected route still redirected to the SWA/Entra identity flow, which proves that production has not yet received this BetterAuth branch. The app deliberately exposes Microsoft OAuth, so the available Google browser session was not used to bypass that provider mismatch. A post-deployment authenticated smoke run remains required.
