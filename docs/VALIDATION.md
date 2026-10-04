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
- `npm test` passed with 20 tests; 4 database-dependent tests were skipped because this shell has no operator `DATABASE_URL`.
- `npm run build` passed with the Next.js production build.
- `npm run db:check` passed for the generated BetterAuth and cashback-cap migrations.
- Terraform `fmt -check` and `validate` passed for both Azure and Floci modules using AzureRM 4.81.0.
- `docker compose config --no-interpolate` passed. The full Compose/browser run was not started because this shell has no operator-owned SQL, BetterAuth, Microsoft OAuth, encryption, and port configuration; no credentials were fabricated.

## External blockers

- Affiliate agreements, provider credentials, merchant tracking links, and signed webhook secrets are not available to the repository agent.
- Real Amazon gift-card inventory must be loaded by an authorized operator.
- Production Azure resources must be imported into the Terraform remote state before the first apply if they already exist.
- DNS and live browser verification must be rerun after the Terraform/BetterAuth deployment.
