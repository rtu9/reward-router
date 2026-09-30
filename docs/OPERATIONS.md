# Operations

Monitor liveness separately from readiness. Alert on failed affiliate ingestion, reconciliation backlog, settlement mismatches, redemption delivery failures, reversal debt, Cosmos throttling/RU spikes, and repeated CI/security failures.

Reconciliation is fail-closed: unresolved events remain non-financial until an operator or deterministic adapter resolves them. Redemption delivery must be retry-safe and inventory identities must never be reused.

Before launch, document backup/restore, encryption-key recovery, provider credential rotation, incident response, settlement dispute handling, reward replacement policy, and rollback procedure. Production changes to financial logic require CI evidence and synchronized updates to `VALIDATION.md` and `PRODUCTION-READINESS.md`.
