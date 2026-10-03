# Reward Router production handoff

Clone `imxade/reward-router` into the **current working directory**, check out `production-hardening-auth-rbac` (PR #10), and read `AGENTS.md`, `docs/START-HERE.md`, `docs/VALIDATION.md`, and `docs/PRODUCTION-READINESS.md`. Continue directly from the repository evidence; do not restate those documents.

## Execution contract

- Complete every remaining production-readiness item that can be implemented or verified with available access. Fix root causes; do not weaken financial, authentication, authorization, idempotency, or zero-fallback invariants.
- For **all local integration/runtime testing**, use **`floci-az`** as the integrated Azure-compatible environment. Do not run a separate `next dev` server or standalone MSSQL/SQL Server service/container. Static/unit-only commands may run directly when they do not require runtime services.
- Deploy the completed application to the **real production environment** and continue verification against the deployed URL. Do not stop at localhost, preview-only validation, or CI.
- Use the available browser and Google account to create/sign into real test accounts where required and verify guest, authenticated, protected, admin/RBAC, persistence, logout/relogin, error, and critical user journeys in production.
- Exercise **real affiliate links/network redirects and attribution behavior** available to the project. Verify actual destination/tracking parameters and persisted click/attribution evidence; never fabricate affiliate approval, conversion, settlement, or commission.
- Exercise **real coupon/gift-card flows** only where valid inventory/provider access exists and doing so is authorized. Do not invent inventory or claim redemption/delivery without provider evidence.
- Validate the **production payment integration** as far as possible **without making real payments or charges**: configuration, checkout/session creation where safe, authentication/authorization boundaries, pending/failure/cancel paths, webhook/idempotency handling using provider-supported non-charge mechanisms if available, and entitlement/ledger fail-closed behavior. Do not submit a real charge.
- Finish durable Azure SQL/Drizzle financial transitions, atomic/idempotent tests, transactional-outbox relay/leasing/retry behavior, idempotent consumers, reconciliation ingestion for documented real provider formats, and remaining gift-card functionality that is supported by real integrations.
- Resolve CodeQL/repository configuration if access permits and obtain a green security-analysis run. Preserve one-day CI artifact retention.
- Test production behavior with the browser until all feasible acceptance paths have concrete evidence. Capture concise screenshots/traces/log references where useful and inspect browser console/network failures.
- Update `docs/VALIDATION.md` and `docs/PRODUCTION-READINESS.md` only for checks actually executed. Leave inaccessible commercial/provider/payment actions explicitly blocked with the exact missing prerequisite.
- Keep commits coherent, keep CI green, remove temporary diagnostics/dead code, and finish with the production deployment in the strongest verified state possible.
