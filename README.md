# RewardRouter

Transparent affiliate rewards based on the exact commission received for each tracked order.

## Core promise
Pending appears only when an authenticated affiliate source reports a matching conversion. Redeemable increases only after that exact commission is reconciled as settled. Reward sharing/platform fee is configuration rather than merchant-specific hardcoding.

## Stack
Next.js, TypeScript, daisyUI/Tailwind, Azure Cosmos DB, Vitest, Playwright, Biome, GitHub Actions, CodeQL.

## Development
Use Node 22. The first GitHub CI bootstrap may generate `package-lock.json` as a one-day artifact; after it is committed, CI must use `npm ci` exclusively.

## Documentation
Start at `docs/START-HERE.md`. `AGENTS.md` defines engineering rules. `docs/VALIDATION.md` records executed evidence; `docs/PRODUCTION-READINESS.md` tracks remaining gates.

## AI
No AI feature is required by the current product, so no AI provider dependency is included.
