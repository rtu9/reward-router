# No production fallbacks

Production must never silently substitute memory storage, development authentication, dummy merchants, fake orders, synthetic balances, simulated affiliate approval/settlement, or placeholder reward inventory when a required provider or configuration is unavailable.

Failure must be explicit, observable, and non-financial. Synthetic fixtures are allowed only in deterministic tests.
