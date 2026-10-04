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

Terraform syntax is checked with the pinned AzureRM provider constraint in both `infra/terraform` and `infra/terraform/floci`. An actual Azure apply, resource import, live BetterAuth OAuth session, affiliate provider conversion, and Amazon inventory delivery require operator-owned credentials and production resources; they must be recorded separately after execution.

## 2026-10-04 local evidence

- `npm run check` passed with no Biome errors or warnings.
- `npm run typecheck` passed with strict TypeScript.
- `npm test` passed with 34 tests; 4 database-dependent tests were skipped because this shell has no operator `DATABASE_URL`.
- `npm run build` passed with the Next.js production build and reported the active `Proxy (Middleware)` matcher.
- `npm audit --audit-level=moderate` and `npm audit --omit=dev --audit-level=high` both reported zero vulnerabilities.
- `npm run db:check` passed for the generated BetterAuth and cashback-cap migrations.
- Terraform `fmt -check` and `validate` passed for both Azure and Floci modules using AzureRM 4.81.0.
- `docker compose config --no-interpolate` passed. The full Compose/browser run was not started because this shell has no operator-owned SQL, BetterAuth, Microsoft OAuth, encryption, and port configuration; no credentials were fabricated.

## 2026-10-04 production browser smoke

Using the installed Chrome profile through `agent-browser`, the read-only smoke test reached the public homepage, `/stores`, `/how-it-works`, `/api/health`, and `/api/ready`. Health and readiness returned HTTP 200. `/dashboard` and `/api/me` still entered the deployed SWA/Entra authentication flow rather than this branch's `/sign-in` and BetterAuth session flow. No affiliate redirect, redemption, admin mutation, or OAuth login was attempted. This is a deployment-state finding, not a pass for the unpushed BetterAuth implementation.

The public catalog displayed one configured store named `Merchant 25ae63cd`. Its production legitimacy could not be established from a read-only browser check; the operator must verify that it is a real approved merchant and disable it through the authorized admin process if it is synthetic.

The deployed homepage response included HSTS, but did not yet include the branch's `X-Frame-Options`, `X-Content-Type-Options`, or CSP headers. These must be rechecked after deployment. The browser accessibility audit found one serious contrast issue in the deployed homepage copy; the branch raises that copy contrast and must be rechecked after deployment.

## External blockers

- Affiliate agreements, provider credentials, merchant tracking links, and signed webhook secrets are not available to the repository agent.
- Real Amazon gift-card inventory must be loaded by an authorized operator.
- Production Azure resources must be imported into the Terraform remote state before the first apply if they already exist.
- DNS and live browser verification must be rerun after the Terraform/BetterAuth deployment.
