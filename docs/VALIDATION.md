# Validation evidence

## 2026-09-30 historical baseline
GitHub Actions CI run `36655121389` on commit `2cb55770d36954fc1e0d76a2c17df7c7f98b276a` completed successfully before the Azure SQL persistence migration. It validated the then-current lockfile, Biome, strict TypeScript, Vitest/coverage, dependency audit, Next.js build, Playwright desktop/mobile twice, and one-day failure-artifact retention.

That historical run is not evidence for the new Drizzle/Azure SQL stack.

## 2026-10-02 Azure SQL / Drizzle migration
The target persistence stack is Azure SQL + Drizzle + node-mssql. The branch also implements the Eventuate Tram transactional-outbox principle without embedding its Java runtime: domain writes and outbox writes share an Azure SQL transaction; SQL Server relay delivery is designed as polling.

All stack-specific readiness gates remain unchecked until the new GitHub Actions run applies generated Drizzle migrations to SQL Server 2022 and passes the complete pipeline.

## Validation rule
A local/static check is not a substitute for GitHub Actions when the checklist names GitHub Actions. CI failures must be fixed at their cause; do not suppress tests or weaken financial/security invariants merely to turn the workflow green.
