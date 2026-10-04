# Security

## Authentication and authorization
Production authentication uses BetterAuth with Microsoft OAuth. BetterAuth persists users, provider accounts, sessions, and verification records in Azure SQL; `src/proxy.ts` and `src/lib/auth.ts` enforce authenticated access and read the application admin role from `app_user_roles`. Static Web Apps hosts the application but does not assign application roles or inject client-principal headers.

There is no development-login account, hardcoded user, runtime seed user, or fallback authentication provider. Playwright creates random test-only BetterAuth users and sessions in the ephemeral Compose database; this setup is not part of the application runtime and is cleaned up after the run.

## Database and messaging
Production SQL uses TLS certificate validation. Connection strings are server-only secrets. Drizzle/node-mssql share a process pool rather than creating a connection for each request. The transactional outbox stores only minimum event payload and never stores gift-card plaintext or provider secrets. Consumers are idempotent and leased delivery tolerates worker restarts.

## Other requirements
Secrets belong only in deployment secret stores. Authenticated mutations require same-origin protection and bounded request bodies. Affiliate ingestion must authenticate the network and enforce replay/idempotency protection. Issuer codes/PINs use AES-256-GCM encryption and never appear in logs, list endpoints, analytics, or browser payloads before delivery. CI permissions remain least privilege; dependency audit and CodeQL are mandatory; production persistence fails closed.
