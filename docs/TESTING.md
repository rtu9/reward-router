# Testing

GitHub Actions is the authoritative automated validation environment. Gates include deterministic dependency installation from the committed lockfile, Drizzle migration consistency, Biome, strict TypeScript, Vitest, dependency audit, Next.js build, and two Playwright runs.

Local and CI runtime verification uses the checked-in Docker Compose stack: `floci-az`, SQL Server 2022, and the production-built application container. The database starts empty and the app container applies migrations before serving traffic, so runtime checks do not start a standalone Next.js or SQL Server process.

The Playwright global setup creates two random, test-only BetterAuth email/password users through a test-only BetterAuth instance, obtains real SQL-backed session cookies, and grants the admin user a database role. Cleanup removes those records. The production application exposes Microsoft OAuth only; the email/password option exists only inside the test setup and is not a runtime fallback. There is no CI header bridge.

Synthetic merchant, affiliate, settlement, reward, redemption, outbox, and gift-card records exist only in isolated unit/integration test data. They are never created by application startup or production paths. Real affiliate and issuer adapters require sandbox/contract evidence before launch.
