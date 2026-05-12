# Detection patterns

This page documents every Tier 1 regex pattern shipped in
`extension/content/tier1-patterns.js`. Each entry lists the false-
positive risk and why the pattern is safe to fire on a hard block.

## Pattern catalog

| ID | Category | Severity | FP risk | Notes |
| --- | --- | --- | --- | --- |
| `aws_access_key` | cloud_credential | critical | very low | AWS keys start with `AKIA` and are exactly 20 chars. |
| `aws_secret_key` | cloud_credential | critical | low (with context) | Requires `aws`/`secret`/`access`/`amazonaws` keyword nearby. |
| `rsa_private_key` | cryptographic_key | critical | none | Matches the literal `-----BEGIN ... PRIVATE KEY-----` envelope. |
| `pgp_private_key` | cryptographic_key | critical | none | PGP key block envelope. |
| `github_pat_classic` | access_token | critical | very low | GitHub classic PATs have a fixed `ghp_` prefix and 36-char body. |
| `github_pat_fine` | access_token | critical | very low | Fine-grained PATs have an 82-char body with explicit prefix. |
| `github_oauth` | access_token | critical | very low | OAuth-issued tokens use `gho_` prefix. |
| `slack_token` | access_token | critical | very low | Slack tokens follow `xox[baprs]-...` shape. |
| `stripe_live_key` | payment_credential | critical | very low | Stripe live secret keys (`sk_live_...`). |
| `stripe_restricted` | payment_credential | critical | very low | Restricted live keys (`rk_live_...`). |
| `sendgrid_api_key` | api_key | high | very low | SendGrid keys have a fixed `SG.X.Y` shape. |
| `twilio_account_sid` | api_key | high | low | 32-hex with `AC` prefix. |
| `twilio_auth_token` | api_key | high | low (with context) | Plain 32-hex; requires `twilio` keyword nearby. |
| `openai_api_key` | api_key | high | very low | OpenAI keys are `sk-...` or `sk-proj-...`, excluding `sk-ant-...`. |
| `anthropic_api_key` | api_key | high | very low | Anthropic keys use `sk-ant-` prefix. |
| `google_api_key` | api_key | high | very low | Google API keys: `AIza` + 35 chars. |
| `azure_connection_string` | cloud_credential | critical | very low | Full `DefaultEndpointsProtocol=...AccountKey=...` shape. |
| `postgres_uri` | database_credential | critical | very low | Requires inline credentials between `:` and `@`. |
| `mysql_uri` | database_credential | critical | very low | Same as Postgres. |
| `mongodb_uri` | database_credential | critical | very low | Includes `mongodb+srv` variant. |
| `redis_uri` | database_credential | high | very low | Standard inline-auth Redis URI. |
| `jwt_token` | auth_token | high | very low | Three base64url segments separated by `.`, each starting with `eyJ`. |
| `internal_ip_private_a/b/c` | internal_network | medium | medium without context | Requires a network keyword nearby (`server`, `host`, `internal`, etc.). |
| `credit_card_visa/mastercard/amex` | pii_financial | critical | low | Card number regex + Luhn checksum. |
| `ssn` | pii_identity | critical | low | Rejects invalid SSN prefixes per SSA rules. |
| `env_file_content` | source_code | high | medium without context | Requires a secret/credential keyword nearby. |
| `hardcoded_password` | source_code | high | low | Matches `password=`, `apiKey=`, etc. with quoted 8+ char value. |

## Adding a new pattern

1. Decide if your candidate is mathematically unambiguous. If not, set
   `requiresContext: true` and supply `contextKeywords`.
2. If your candidate is numeric (card number, IBAN), set `luhnCheck:
   true` or write a custom validator.
3. Add tests in `extension/tests/tier1-patterns.test.js`:
   - One true positive in a realistic context.
   - One true negative similar to the positive but slightly off.
   - One edge case (boundary length, invalid checksum, etc.).
4. Update the table above.

## Deduplication

When multiple patterns match overlapping ranges (e.g. an Anthropic key
captured inside a hard-coded password assignment), the engine prefers
the more *specific* match. The rule is:

1. Higher severity wins.
2. Among equal severities, a "credential-type" category wins over a
   "container" category like `source_code`.
3. Otherwise the longer match wins.

This is implemented in the `dedupe()` function in
`tier1-patterns.js`.
