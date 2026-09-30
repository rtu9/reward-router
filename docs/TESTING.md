# Testing

CI is the authoritative validation environment. Required gates are deterministic `npm ci`, Biome check, strict TypeScript, Vitest coverage, production dependency audit, Next.js production build, Playwright Chromium on desktop and mobile, and a second clean Playwright execution to expose state leakage. Failure artifacts are retained for one day.

## Authentication fixture rule

No runtime dummy account is permitted. GitHub Actions starts an ephemeral PostgreSQL 17 service and executes `tests/fixtures/ci-auth.sql`, which creates exactly one synthetic CI identity and its role rows. The workflow reads that identity back from SQL and derives two client-principal views from the same account: authenticated-only and authenticated+admin. Playwright uses those SQL-derived principals to verify anonymous rejection, authenticated access, admin access, and authenticated-user denial on the admin surface. The CI header bridge is disabled in production by code.

Unit tests cover reward arithmetic, attribution collisions, replay safety, commission revisions, settlement, reversals/debt, redemption reservation/delivery/release, issuer inventory reuse, encryption, runtime configuration, and persistence boundaries. Browser tests cover public navigation, explicit empty states, responsive overflow, liveness, readiness, authentication, and RBAC.

Real affiliate and issuer adapters require sandbox/contract fixtures and reconciliation evidence before merchant launch. Synthetic merchant, affiliate, settlement, gift-card, or financial records must never be introduced into the production runtime.
