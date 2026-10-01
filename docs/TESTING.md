# Testing

CI is the authoritative automated validation environment. Gates include deterministic dependency installation from the committed lockfile, Prisma validation, Biome, strict TypeScript, Vitest coverage, dependency audit, Next.js build, and two Playwright runs.

CI uses SQL Server 2022 with Prisma's `sqlserver` provider so schema, constraints, transactions, and query behavior stay close to Azure SQL. The database starts empty.

Exactly one synthetic account is created through Prisma in CI. Its SQL role rows are read back to derive authenticated-only and authenticated+admin client principals. The CI header bridge is disabled in production.

No synthetic merchant, affiliate, settlement, reward, redemption, or gift-card records are created by CI. Real affiliate and issuer adapters require sandbox/contract evidence before launch.
