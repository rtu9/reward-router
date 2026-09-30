# Security

Production requirements include: no development authentication path; secrets only through deployment secret stores; strict same-origin checks on authenticated mutations; bounded request bodies; authenticated affiliate webhooks/report ingestion; replay/idempotency protection; encrypted issuer codes/PINs with AES-256-GCM; no reward secrets in logs/list endpoints/analytics; least-privilege CI permissions; dependency audit and CodeQL; and fail-closed persistence.

The gift-card encryption key must decode to exactly 32 bytes and be backed up securely before real inventory import. Never commit provider credentials, Azure keys, issuer codes, webhook secrets, or decrypted reward inventory.
