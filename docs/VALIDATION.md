# Validation evidence

## 2026-09-30 repository bootstrap

Confirmed through the connected GitHub integration:
- repository `imxade/reward-router` exists and is private;
- authenticated connection has admin/push access;
- source, tests, infrastructure and documentation are being published to the repository;
- CI workflow is configured for every push and pull request with no branch filter;
- Playwright failure artifacts and bootstrap lockfile artifact are configured for one-day retention.

Not yet claimed as passing: dependency installation, Biome, TypeScript, Vitest coverage, npm audit, Next.js build, Playwright, CodeQL, production Cosmos, authentication, affiliate adapters, or reward issuer integration. These remain pending until GitHub Actions or real-provider validation supplies evidence.

### Validation rule
A local/static check is not a substitute for GitHub Actions when the checklist names GitHub Actions. CI failures must be fixed at their cause; do not suppress tests or weaken financial/security invariants merely to turn the workflow green.
