# Production readiness

This file records the current implementation boundary. A checked item means the code path exists; executed evidence belongs in `VALIDATION.md` and must name the command or deployment that produced it.

## Repository and CI

- [x] BetterAuth Microsoft OAuth and SQL-backed sessions replace SWA built-in authentication.
- [x] Application admin membership is stored in `app_user_roles`.
- [x] CI runs the same Docker Compose runtime shape as local integration testing: Floci-az, SQL Server 2022, and the production-built app container.
- [x] CI runs Drizzle consistency, Biome, strict TypeScript, Vitest, dependency audit, production build, and two Playwright passes.
- [x] CI failure artifacts use one-day retention.
- [ ] A fresh post-migration CI run and live browser session must be recorded after deployment.

## Financial correctness

- [x] Integer-paise reward split and bigint-backed durable commission arithmetic.
- [x] Exact event replay and collision guards.
- [x] Cross-user order/conversion ownership guards.
- [x] Partial commission revisions and reversal debt.
- [x] Settlement-backed redeemability and append-only ledger evidence.
- [x] Ordered append-only transaction journal covers click, conversion, settlement, ledger, inventory, and redemption transitions; replay helpers reject impossible projections.
- [x] Atomic redemption reservation/delivery and inventory non-reuse; journal replay also understands a future release transition.
- [x] Per-platform cashback cap is configured in the store catalog and snapshotted on each click.
- [x] Unmatched or unauthenticated affiliate events fail closed without credit.

## Product scope

- [x] Simple public store catalog with live SQL-backed cashback limits.
- [x] Provider-neutral signed affiliate event contract for multiple networks.
- [x] Amazon-only initial gift-card inventory and redemption enforcement.
- [x] Encrypted gift-card code/PIN storage.
- [ ] Merchant/network agreements, tracking parameters, provider credentials, and controlled conversion evidence.
- [ ] Real Amazon gift-card inventory loaded by an operator.

## Infrastructure

- [x] Terraform is the canonical Azure deployment source under `infra/terraform`.
- [x] Terraform provisions Azure SQL, firewall rules, Static Web App, and app settings without committed secrets.
- [x] Separate Floci Terraform compatibility module documents the supported control-plane scope.
- [ ] Existing production resources imported into the Terraform state backend and deployment workflow executed.
- [ ] Production domain/DNS and live post-deployment BetterAuth browser verification recorded.

The remaining external product work is affiliation and issuer operations, not a runtime mock or synthetic success path. See `docs/AFFILIATE-INTEGRATION.md` and `docs/VALIDATION.md`.
