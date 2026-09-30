# Testing

CI is the authoritative validation environment. Required gates: deterministic install from committed lockfile after bootstrap, Biome check, strict TypeScript, Vitest coverage, production dependency audit, Next.js build, Playwright Chromium on desktop and mobile, and a second clean Playwright execution to expose state leakage. Failure artifacts are retained for one day.

Unit tests cover reward arithmetic, attribution collisions, replay safety, commission revisions, settlement, reversals/debt, redemption reservation/delivery/release, issuer inventory reuse, encryption, runtime configuration, and persistence boundaries. Browser tests cover public navigation, explicit empty states, responsive overflow, liveness, and readiness.

Real affiliate and issuer adapters require sandbox/contract fixtures and reconciliation evidence before merchant launch.
