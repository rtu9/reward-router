# Validation evidence

Only commands and deployments actually executed belong here. Historical evidence from the former SWA-authenticated application is intentionally not repeated because it does not prove the BetterAuth or Terraform migration.

## Current implementation checks

The current change requires these local gates before any push:

```text
npm run check
npm run typecheck
npm test
npm run build
```

Runtime checks use `docker compose up --build --wait` with the checked-in Floci-az, SQL Server 2022, and production-built application services. Playwright requires `REWARD_ROUTER_BASE_URL` and does not start a standalone development server or database.

Terraform syntax is checked with the pinned AzureRM provider constraint in both `infra/terraform` and `infra/terraform/floci`. The native Terraform binary is not installed in this shell, so the official `hashicorp/terraform:1.8.5` container is used for these checks and by the deployment workflow. A local Azure CLI-authenticated Terraform check uses the Azure CLI container with the CLI profile mounted read-only and copied to an ephemeral writable directory. An actual Azure apply, remote-state import, live BetterAuth OAuth session, affiliate provider conversion, and Amazon inventory delivery require operator-owned credentials and production resources; they must be recorded separately after execution.

## 2026-10-04 local evidence

- `npm run check` passed with no Biome errors or warnings (`Checked 90 files`).
- `npm run typecheck` passed with strict TypeScript.
- The host-only `npm test` run passed with 39 tests; 4 database-dependent tests were skipped because this shell has no operator `DATABASE_URL`.
- `npm run build` passed with the Next.js production build and reported the active `Proxy (Middleware)` matcher.
- `npm audit --audit-level=moderate` and `npm audit --omit=dev --audit-level=high` both reported zero vulnerabilities.
- `npm run db:check` passed for the generated BetterAuth and cashback-cap migrations.
- Terraform `fmt -check` and `validate` passed for both Azure and Floci modules in the official Terraform 1.8.5 container using AzureRM 4.81.0.
- The Docker Azure CLI/Terraform check verified the Terraform 1.8.5 archive checksum, initialized the Azure module, imported the existing resource group into temporary local state, and completed `plan -refresh-only` against the test Azure subscription. No apply and no remote-state write were performed.
- `docker compose config` passed with explicit remapped local ports. The parity run used generated CI-only secrets and configuration values; it did not add runtime catalog, affiliate, settlement, inventory, or authentication fixtures.
- The complete checked-in Compose parity run passed with Floci-az, SQL Server, and the production-built application: `/api/health` and `/api/ready` returned the real SQL-backed success response, `npm run db:prepare:ci` passed, `npm test` passed with 43 tests and no skips, and `npm run test:e2e` passed all 16 desktop/mobile tests.
- A final direct `agent-browser` smoke against that same Compose-built application opened `/` and `/stores`, observed the `RewardRouter` title and expected headings, and confirmed `/api/health` returned `{"ok":true,"service":"reward-router","database":"azure-sql"}`. The browser session and temporary Compose volumes were removed afterward.

## 2026-10-04 production browser smoke

Using the installed Chrome profile through `agent-browser`, the read-only smoke test reached the public homepage, `/stores`, `/how-it-works`, `/api/health`, and `/api/ready`. Health and readiness returned HTTP 200. `/dashboard` and `/api/me` still entered the deployed SWA/Entra authentication flow rather than this branch's `/sign-in` and BetterAuth session flow. No affiliate redirect, redemption, admin mutation, or OAuth login was attempted. This is a deployment-state finding, not a pass for the unpushed BetterAuth implementation.

The public catalog displayed one configured store named `Merchant 25ae63cd`. Its production legitimacy could not be established from a read-only browser check; the operator must verify that it is a real approved merchant and disable it through the authorized admin process if it is synthetic.

The deployed homepage response included HSTS, but did not yet include the branch's `X-Frame-Options`, `X-Content-Type-Options`, or CSP headers. These must be rechecked after deployment. The browser accessibility audit found one serious contrast issue in the deployed homepage copy; the branch raises that copy contrast and must be rechecked after deployment.

## External blockers

- Affiliate agreements, provider credentials, merchant tracking links, and signed webhook secrets are not available to the repository agent.
- Real Amazon gift-card inventory must be loaded by an authorized operator.
- Production Azure resources must be imported into the Terraform remote state before the first apply if they already exist.
- DNS and live browser verification must be rerun after the Terraform/BetterAuth deployment.
