# Security

## Authentication and authorization
Production authentication is delegated to Azure Static Web Apps / Microsoft Entra. The application accepts the platform-provided `x-ms-client-principal` identity and independently enforces `authenticated` and `admin` roles. `staticwebapp.config.json` also enforces those boundaries at the hosting edge.

There is no development-login account, hardcoded user, runtime seed user, or fallback authentication provider. GitHub Actions is the sole exception: CI creates exactly one synthetic identity in an ephemeral SQL Server database, reads that identity and its roles back through Drizzle, and converts those rows into client-principal headers for deterministic authorization tests. The CI header bridge is accepted only when `CI=true`, `CI_AUTH_TESTING=true`, and `NODE_ENV` is not production.

## Database and messaging
Production SQL uses TLS certificate validation. Connection strings are server-only secrets. Drizzle/node-mssql share a process pool rather than creating a connection for each request. The transactional outbox stores only minimum event payload and never stores gift-card plaintext or provider secrets. Consumers are idempotent and leased delivery tolerates worker restarts.

## Other requirements
Secrets belong only in deployment secret stores. Authenticated mutations require same-origin protection and bounded request bodies. Affiliate ingestion must authenticate the network and enforce replay/idempotency protection. Issuer codes/PINs use AES-256-GCM encryption and never appear in logs, list endpoints, analytics, or browser payloads before delivery. CI permissions remain least privilege; dependency audit and CodeQL are mandatory; production persistence fails closed.
