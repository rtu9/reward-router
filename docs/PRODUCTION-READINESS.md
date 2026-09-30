# Production readiness checklist

This file records gates, not aspirations. Check an item only after the referenced validation actually runs.

## Repository and CI
- [x] Private GitHub repository exists.
- [x] Committed `package-lock.json`; CI uses `npm ci` only.
- [x] Biome passes in GitHub Actions.
- [x] Strict TypeScript passes in GitHub Actions.
- [x] Unit tests and coverage pass in GitHub Actions.
- [x] Production dependency audit passes policy.
- [x] Next.js production build passes.
- [x] Playwright desktop/mobile passes twice from clean state.
- [ ] CodeQL passes; current v4 analysis must complete successfully before checking this item.
- [x] CI artifacts use one-day retention.

## Financial correctness
- [x] Integer-paise reward split core implemented.
- [x] Exact event replay and collision guards implemented in domain core.
- [x] Cross-user order/conversion ownership guards implemented in domain core.
- [x] Partial commission revisions and reversal debt represented in domain core.
- [x] Redemption reservation/delivery/release and inventory non-reuse represented in domain core.
- [ ] Durable Cosmos implementation covers all financial entities and atomic/idempotent transitions.
- [ ] Reconciliation/settlement ingestion implemented against real affiliate formats.

## Product
- [ ] Production authentication and authorization implemented/tested.
- [ ] Store administration and tracked outbound activation implemented.
- [ ] User order/reward history backed by durable data.
- [ ] Gift-card inventory administration and delivery implemented end to end.
- [ ] Merchant/network terms reviewed before each store is enabled.

## Infrastructure
- [ ] Cosmos resources deployed and transactional behavior tested live.
- [ ] Production hosting deployed with secrets configured.
- [ ] Monitoring, alerts, backup/recovery and rollback tested.

See `VALIDATION.md` for executed evidence and blockers.
