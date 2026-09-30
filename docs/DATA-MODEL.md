# Data model

Core durable entities: user, store, click, affiliate event evidence, immutable attribution claim, conversion component, merchant order, settlement evidence, append-only reward ledger entry, balance projection, reconciliation case, redemption, and encrypted issuer inventory.

Financial documents use integer paise and stable idempotency keys. Balance projections are derived state. Raw provider payloads should not be retained by default; store normalized evidence plus cryptographic hashes/references when needed for reconciliation.
