# Agent instructions

Read in this order: `docs/START-HERE.md`, `docs/ARCHITECTURE.md`, `docs/ACCEPTANCE.md`, `docs/VALIDATION.md`, `docs/NO-FALLBACKS.md`, then current git status/log.

Do not create runtime dummy merchants, orders, balances, affiliate success, settlement success, issuer codes, or authentication success. Synthetic data belongs only in `tests/`.

Configuration hygiene: do not hardcode business percentages, thresholds, timeouts, resource budgets, reward destinations, affiliate URLs, or provider endpoints when they can be operator configuration. Protocol constants and test-only fixtures are exceptions. Mutable operator settings must not be frozen at module import time when runtime resolution is feasible.

Financial rules: exact click/order/conversion attribution, idempotent event identities, append-only monetary evidence, settlement-backed redeemability, and fail-closed reconciliation are authority. Never turn an unmatched event into a credit.

Use TypeScript/TSX/JSON/YAML/Bicep/Markdown. Keep changes modular, keep docs synchronized with implementation evidence, and never claim a validation passed unless it actually ran.

AI is not required for the product. Do not add an AI dependency or use any AI provider key unless a concrete product requirement is approved later.
