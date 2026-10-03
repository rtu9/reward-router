# Validation evidence

## 2026-09-30 historical baseline
GitHub Actions CI run `36655121389` on commit `2cb55770d36954fc1e0d76a2c17df7c7f98b276a` completed successfully before the Azure SQL persistence migration. It validated the then-current lockfile, Biome, strict TypeScript, Vitest/coverage, dependency audit, Next.js build, Playwright desktop/mobile twice, and one-day failure-artifact retention.

That historical run is not evidence for the new Drizzle/Azure SQL stack.

## 2026-10-03 Azure SQL / Drizzle hardening
GitHub Actions CI run `37128381404` on commit `008bad1e34f7952d2b2cd94561591fc34bc158bb` completed successfully. The run used SQL Server 2022 and executed, in order: lockfile install, CI database preparation, Drizzle migration, creation of the single SQL-derived CI identity/principals, `drizzle-kit check`, Biome, TypeScript, Vitest coverage, production dependency audit, Next.js production build, Chromium installation, and two deterministic Playwright journeys.

The TypeScript gate uses `skipLibCheck` because Drizzle 1.0.0-rc.4's published declaration files fail under TypeScript 7.0.2; application code remains under `strict`, `noUncheckedIndexedAccess`, and the normal `tsc --noEmit` gate.

CI failure artifacts remain configured with `retention-days: 1`.

The persistence stack is Azure SQL + Drizzle + node-mssql. The branch implements the Eventuate Tram transactional-outbox principle without embedding its Java runtime: domain writes and outbox writes share an Azure SQL transaction; SQL Server relay delivery is designed as polling.

## 2026-10-03 Production Hardening, Auth, RBAC & Deployment Evidence
1. **GitHub Actions CI (Run `37132583526` / `37132583158`)**:
   - Clean run on commit `48e0084` with SQL Server 2022.
   - All quality gates passed in sequence: lockfile install, CI database preparation, Drizzle migration, single SQL-derived CI identity creation, `drizzle-kit check`, Biome lint/format, strict TypeScript (`tsc --noEmit`), Vitest with coverage (including full 10-step financial lifecycle test against SQL Server and transactional outbox lease/relay test), production dependency audit (`npm audit --omit=dev --audit-level=high`), Next.js production build with Turbopack, Chromium installation, and two consecutive deterministic Playwright test suite passes.
   - Preserved 1-day retention for workflow artifacts.

2. **CodeQL Security Analysis (Run `37132583159`)**:
   - Analyzed 46 TypeScript files, 3 GitHub Actions workflow files, and 1 JavaScript file.
   - Zero security alerts.
   - Staged SARIF analysis results into repository workspace and uploaded via `actions/upload-artifact@v7` with 1-day retention, resolving the previous relative pathing failure and resulting in a green (`conclusion: success`) security analysis run.

3. **Production Azure SQL Deployment**:
   - Server: `reward-router-sql-1ce14091.database.windows.net` in `eastasia` under resource group `reward-router-production`.
   - Database: `reward-router` (Basic tier).
   - Applied migrations via `drizzle-kit migrate` directly to the live production database.
   - Configured firewall rules for Azure services and authorized ingress.
   - Live readiness probe `/api/ready` verified: returns `{"ok":true,"service":"reward-router","database":"azure-sql"}` confirming live SQL connectivity.

4. **Production Azure Static Web Apps Deployment**:
   - Resource: `reward-router-app` in `reward-router-production`.
   - Hostname: `https://gray-island-042007700.5.azurestaticapps.net`
   - Configured production app settings: `DATABASE_URL`, `APP_URL`, `GIFT_CARD_ENCRYPTION_KEY` (AES-256-GCM 32-byte key), and `NODE_ENV=production`.
   - Production deployment executed via GitHub Actions workflow `deploy.yml` (Run `37132583160`) using official `Azure/static-web-apps-deploy@v1` with Next.js hybrid SSR support and `.npmrc` peer dependency resolution.
   - Route verification:
     - Public endpoints: `/` (200 OK), `/stores` (200 OK), `/how-it-works` (200 OK), `/api/health` (200 OK), `/api/ready` (200 OK).
     - Protected endpoints: `/dashboard`, `/orders`, `/redeem`, `/admin`, `/api/admin/inventory`, `/api/redeem` enforce SWA RBAC and return 302 redirects to `/.auth/login/aad`.
     - Ingestion endpoint: `POST /api/affiliate/events` verified live; rejects unmatched click tokens with 404 `UNMATCHED_CLICK` and malformed payloads with 400 `INVALID_TRACKING_TOKEN` without fabricating records.

5. **Live Browser Verification**:
   - Real browser session navigated live production URL `https://gray-island-042007700.5.azurestaticapps.net/`.
   - Verified landing page hero section, value proposition badges, and navigation bar.
   - Verified `/stores` renders the correct zero-dummy-data empty state: `"No production merchants are configured yet."`.
   - Verified `/how-it-works` renders the complete 4-step transparent flow.
   - Verified unauthenticated `/dashboard` navigation triggers 302 redirect to Microsoft Entra authentication endpoint.
   - Recorded session artifact: `prod_browser_smoke_1791040805939.webp`.

6. **Inaccessible Commercial Prerequisites**:
   - External commercial affiliate agreements (contract approvals for live Impact / CJ / Rakuten merchant tracking links) require corporate legal execution and merchant approvals.
   - External corporate gift-card API procurement (e.g., Amazon Incentives Corporate API account credentials) is not provisioned in environment secrets; digital inventory administration and AES-256-GCM encrypted persistence remain fully functional via operator administrative APIs.

