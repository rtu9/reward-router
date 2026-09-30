# Validation evidence

## 2026-09-30 GitHub CI hardening

Repository: `imxade/reward-router` (private).

Authoritative GitHub Actions CI run `36655121389` on commit `2cb55770d36954fc1e0d76a2c17df7c7f98b276a` completed successfully after the dependency/security hardening loop.

Validated in GitHub Actions:
- deterministic install from committed `package-lock.json` with `npm ci`;
- Biome check;
- strict TypeScript check;
- Vitest unit suite: 16 tests passing in the preceding diagnostic run, with overall V8 coverage reported at 78.04% statements / 73.37% branches / 79.48% functions / 87.12% lines;
- production dependency audit at `high` threshold after upgrading Next.js to 16.3.7;
- Next.js production build;
- Playwright Chromium installation;
- deterministic Playwright desktop/mobile suite, executed twice successfully;
- final CI token permissions reduced back to `contents: read`;
- failure artifact retention configured for one day.

The hardening loop also found and fixed real failures rather than suppressing them: npm peer-resolver bootstrap instability, Tailwind v4 parsing in Biome, repository formatting drift, ES2024 Promise library typing required by Next.js, Vitest accidentally collecting Playwright tests, and critical/high advisories in the original Next.js dependency tree.

CodeQL v4 is configured and running separately; do not mark that gate complete until the security-analysis job finishes successfully.

## External gates still unvalidated
Production Cosmos transactional behavior, production authentication/authorization, real affiliate adapters and settlement reports, issuer-backed gift-card fulfilment, deployment secrets, monitoring/alerts, backup/recovery, and commercial/legal merchant approval require their real external systems and credentials.

## Validation rule
A local/static check is not a substitute for GitHub Actions when the checklist names GitHub Actions. CI failures must be fixed at their cause; do not suppress tests or weaken financial/security invariants merely to turn the workflow green.
