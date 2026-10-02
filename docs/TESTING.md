# Testing

GitHub Actions is the authoritative automated validation environment. Gates include deterministic dependency installation from the committed lockfile, Drizzle migration consistency/application, Biome, strict TypeScript, Vitest coverage, dependency audit, Next.js build, and two Playwright runs.

CI uses SQL Server 2022 through node-mssql/Drizzle so schema constraints, transactions and query behavior stay close to Azure SQL. The database starts empty.

Exactly one synthetic account is created in the ephemeral SQL Server CI database. Its role rows are read back to derive authenticated-only and authenticated+admin client principals. The CI header bridge is disabled in production.

No synthetic merchant, affiliate, settlement, reward, redemption, outbox business message, or gift-card record is created as test business data. Real affiliate and issuer adapters require sandbox/contract evidence before launch.
