# Security

## Authentication and authorization

Production authentication is delegated to Azure Static Web Apps / Microsoft Entra. The application accepts the platform-provided `x-ms-client-principal` identity and independently enforces the `authenticated` and `admin` role boundaries for protected application surfaces. `staticwebapp.config.json` also enforces those boundaries at the hosting edge.

There is no development-login account, hardcoded user, runtime seed user, or fallback authentication provider. GitHub Actions is the sole exception: CI creates one synthetic identity in an ephemeral PostgreSQL service, reads that identity and its roles back from SQL, and converts those rows into the client-principal headers used by deterministic Playwright authorization tests. The `x-ci-client-principal` bridge is accepted only when `CI=true`, `CI_AUTH_TESTING=true`, and `NODE_ENV` is not `production`.

## Other requirements

Secrets must exist only in deployment secret stores. Authenticated mutations require same-origin protection and bounded request bodies. Affiliate webhooks/report ingestion must authenticate the network and enforce replay/idempotency protection. Issuer codes/PINs use AES-256-GCM encryption and must never appear in logs, list endpoints, analytics, or browser payloads before delivery. CI permissions remain least privilege; dependency audit and CodeQL are mandatory; production persistence fails closed.

The gift-card encryption key must decode to exactly 32 bytes and be backed up securely before real inventory import. Never commit provider credentials, Azure keys, issuer codes, webhook secrets, or decrypted reward inventory.
