# Production readiness checklist

This file records gates, not aspirations. Check an item only after the referenced validation actually runs.

## Repository and CI
- [x] Private GitHub repository exists.
- [x] CI failure artifacts use one-day retention.
- [ ] Drizzle dependency lockfile and generated migration are committed.
- [ ] Drizzle migration consistency check passes in GitHub Actions.
- [ ] Drizzle migration applies cleanly to SQL Server 2022 in GitHub Actions.
- [ ] Biome passes on the Drizzle migration.
- [ ] Strict TypeScript passes on the Drizzle migration.
- [ ] Unit tests and coverage pass on the Drizzle migration.
- [ ] Production dependency audit passes policy on the Drizzle dependency graph.
- [ ] Next.js production build passes on the Drizzle migration.
- [ ] Playwright desktop/mobile passes twice using the SQL-derived CI identity.
- [ ] CodeQL passes on the Drizzle migration.

## Financial correctness
- [x] Integer-paise reward split core implemented.
- [x] Exact event replay and collision guards implemented in domain core.
- [x] Cross-user order/conversion ownership guards implemented in domain core.
- [x] Partial commission revisions and reversal debt represented in domain core.
- [x] Redemption reservation/delivery/release and inventory non-reuse represented in domain core.
- [ ] Durable Azure SQL/Drizzle implementation covers all financial entities and atomic/idempotent transitions.
- [ ] Reconciliation/settlement ingestion implemented against real affiliate formats.

## Product
- [x] SWA/Entra authentication boundary and application RBAC implemented; live deployment remains unvalidated.
- [x] Store administration and durable tracked outbound activation implemented.
- [x] User order/reward history reads durable SQL state.
- [ ] Gift-card inventory administration and delivery implemented end to end.
- [ ] Merchant/network terms reviewed before each store is enabled.

## Messaging
- [x] Transactional outbox schema is defined.
- [x] Click and ledger mutations write outbox rows atomically with domain state.
- [ ] Stateless polling relay, leasing and idempotent consumer tests implemented.
- [ ] Production scheduler/relay deployment validated.

## Infrastructure
- [ ] Azure SQL free-offer database deployed and transactional behavior tested live.
- [ ] Azure Static Web Apps deployment completed with production settings/secrets.
- [ ] Monitoring, alerts, backup/recovery and rollback tested.

See `VALIDATION.md` for executed evidence and blockers.
