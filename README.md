# RewardRouter

Transparent affiliate rewards based on the exact commission received for each tracked order.

## Core promise
Pending appears only when an authenticated affiliate source reports a matching conversion. Redeemable increases only after that exact commission is reconciled as settled. Reward sharing/platform fee is configuration rather than merchant-specific hardcoding.

## Stack
Next.js, TypeScript, daisyUI/Tailwind, Prisma ORM, Azure SQL Database, Azure Static Web Apps, Vitest, Playwright, Biome, GitHub Actions, and CodeQL.

## Persistence
Azure SQL is the sole application database. Prisma is the application data-access and migration layer. There is no memory/Cosmos runtime fallback and no production seed data.

## Hosting
Azure Static Web Apps is the target host. The Free plan is the initial target; correctness does not depend on a paid plan.

## CI
GitHub CI uses disposable SQL Server with the same Prisma provider as Azure SQL. It creates exactly one synthetic account solely for authentication/RBAC verification and no synthetic business or financial records.
