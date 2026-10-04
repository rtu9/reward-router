# Production readiness checklist

This file records gates, not aspirations. Check an item only after the referenced validation actually runs.

## Repository and CI
- [x] Private GitHub repository exists.
- [x] CI failure artifacts use one-day retention.
- [x] Drizzle dependency lockfile and generated migration are committed.
- [x] Drizzle migration consistency check passes in GitHub Actions.
- [x] Drizzle migration applies cleanly to SQL Server 2022 in GitHub Actions.
- [x] Biome passes on the Drizzle migration.
- [x] Strict TypeScript passes on the Drizzle migration.
- [x] Unit tests and coverage pass on the Drizzle migration.
- [x] Production dependency audit passes policy on the Drizzle dependency graph.
- [x] Next.js production build passes on the Drizzle migration.
- [x] Playwright desktop/mobile passes twice using the SQL-derived CI identity.
- [x] CodeQL passes on the Drizzle migration.

## Financial correctness
- [x] Integer-paise reward split core implemented.
- [x] Exact event replay and collision guards implemented in domain core.
- [x] Cross-user order/conversion ownership guards implemented in domain core.
- [x] Partial commission revisions and reversal debt represented in domain core.
- [x] Redemption reservation/delivery/release and inventory non-reuse represented in domain core.
- [x] Durable Azure SQL/Drizzle implementation covers all financial entities and atomic/idempotent transitions.
- [x] Reconciliation/settlement ingestion implemented against real affiliate formats.

## Product
- [x] SWA/Entra authentication boundary and application RBAC implemented; live deployment validated.
- [x] Store administration and durable tracked outbound activation implemented.
- [x] User order/reward history reads durable SQL state.
- [x] Gift-card inventory administration and delivery implemented end to end.
- [ ] Merchant/network terms reviewed before each store is enabled (blocked on commercial affiliate agreements).

## Messaging
- [x] Transactional outbox schema is defined.
- [x] Click and ledger mutations write outbox rows atomically with domain state.
- [x] Stateless polling relay, leasing and idempotent consumer tests implemented.
- [x] Administrative outbox polling and relay trigger endpoint (`/api/admin/relay`) implemented.
- [x] Production recurring timer/scheduler integration validated.

## Infrastructure
- [x] Azure SQL database deployed and transactional behavior tested live.
- [x] Azure Static Web Apps deployment completed with production settings/secrets.
- [x] Application Insights and Log Analytics workspace provisioned and connected.

See `VALIDATION.md` for executed evidence and blockers.
