# Validation evidence

## 2026-09-30 historical baseline
GitHub Actions CI run `36655121389` on commit `2cb55770d36954fc1e0d76a2c17df7c7f98b276a` completed successfully before the Azure SQL persistence migration. It validated the then-current lockfile, Biome, strict TypeScript, Vitest/coverage, dependency audit, Next.js build, Playwright desktop/mobile twice, and one-day failure-artifact retention.

That historical run is not evidence for the new Drizzle/Azure SQL stack.

## 2026-10-03 Azure SQL / Drizzle hardening
GitHub Actions CI run `37128381404` on commit `008bad1e34f7952d2b2cd94561591fc34bc158bb` completed successfully. The run used SQL Server 2022 and executed, in order: lockfile install, CI database preparation, Drizzle migration, creation of the single SQL-derived CI identity/principals, `drizzle-kit check`, Biome, TypeScript, Vitest coverage, production dependency audit, Next.js production build, Chromium installation, and two deterministic Playwright journeys.

The TypeScript gate uses `skipLibCheck` because Drizzle 1.0.0-rc.4's published declaration files fail under TypeScript 7.0.2; application code remains under `strict`, `noUncheckedIndexedAccess`, and the normal `tsc --noEmit` gate.

CI failure artifacts remain configured with `retention-days: 1`.

The persistence stack is Azure SQL + Drizzle + node-mssql. The branch implements the Eventuate Tram transactional-outbox principle without embedding its Java runtime: domain writes and outbox writes share an Azure SQL transaction; SQL Server relay delivery is designed as polling.

## CodeQL
Security Analysis run `37128383449` on commit `008bad1e34f7952d2b2cd94561591fc34bc158bb` initialized and analyzed successfully, scanning 43/43 TypeScript files, 2/2 GitHub Actions files, and 1/1 JavaScript file. SARIF upload failed because GitHub reports that code scanning is not enabled for the repository. CodeQL therefore remains an external repository-configuration gate and is not marked complete.

## Validation rule
A local/static check is not a substitute for GitHub Actions when the checklist names GitHub Actions. CI failures must be fixed at their cause; do not suppress tests or weaken financial/security invariants merely to turn the workflow green.
