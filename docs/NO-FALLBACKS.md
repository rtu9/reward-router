# No production fallbacks

Production must never silently substitute memory storage, an alternate database, development authentication, dummy merchants, fake orders, synthetic balances, simulated affiliate approval/settlement, or placeholder reward inventory.

Azure SQL through Drizzle ORM and node-mssql is the sole application persistence path. Missing configuration or unavailable durable storage must fail explicitly and must not create financial state.

The only synthetic account permitted is the single ephemeral SQL identity created inside GitHub Actions for deterministic authentication/RBAC tests. No synthetic merchant, affiliate, settlement, financial, redemption, or gift-card records are permitted.
