# Production readiness checklist

This file records gates, not aspirations. Check an item only after the referenced validation actually runs. No merchant, financial, authentication, or reward fixture is permitted in the production runtime.

## Repository and CI
- [x] Private GitHub repository exists.
- [x] Committed `package-lock.json`; CI uses `npm ci` only.
- [x] Biome passes in GitHub Actions on the current default-branch baseline.
- [x] Strict TypeScript passes in GitHub Actions on the current default-branch baseline.
- [x] Unit tests and coverage pass in GitHub Actions on the current default-branch baseline.
- [x] Production dependency audit passes policy on the current default-branch baseline.
- [x] Next.js production build passes on the current default-branch baseline.
- [x] Playwright desktop/mobile passes twice from clean state on the current default-branch baseline.
- [ ] CodeQL passes on the production-hardening head.
- [x] CI artifacts use one-day retention.
- [ ] SQL-derived single-account authentication/RBAC Playwright suite passes twice on the production-hardening head.

## Financial correctness
- [x] Integer-paise reward split core implemented.
- [x] Exact event replay and collision guards implemented in domain core.
- [x] Cross-user order/conversion ownership guards implemented in domain core.
- [x] Partial commission revisions and reversal debt represented in domain core.
- [x] Redemption reservation/delivery/release and inventory non-reuse represented in domain core.
- [ ] Durable Azure SQL implementation covers all financial entities and atomic/idempotent transitions.
- [ ] Reconciliation/settlement ingestion implemented against real affiliate formats.

## Product
- [ ] Production authentication and authorization implemented/tested. Azure SWA/Entra principal parsing, edge rules, application RBAC, and SQL-derived CI tests are implemented on PR #10; check only after CI is green.
- [ ] Store administration and tracked outbound activation implemented/tested. Validated admin writes and fail-closed durable click persistence are implemented on PR #10; check only after CI is green and Azure SQL integration is exercised.
- [ ] User order/reward history backed by durable data.
- [ ] Gift-card inventory administration and delivery implemented end to end.
- [ ] Merchant/network terms reviewed before each store is enabled.

## Infrastructure
- [ ] Azure SQL resources deployed and transactional behavior tested live.
- [ ] Azure Static Web Apps production hosting deployed with Entra and secrets configured.
- [ ] Monitoring, alerts, backup/recovery and rollback tested.

See `VALIDATION.md` for executed evidence and blockers.
