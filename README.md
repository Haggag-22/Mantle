# Mantle — Employee AI Protection

> **The CrowdStrike + Cloudflare for AI systems.** Detect, block, redact and audit every sensitive-data exposure your employees create across ChatGPT, Claude, Gemini, Copilot, and the long tail of consumer AI tools — in real time, with sub-millisecond latency, and without ever sending raw secrets off-device.

Mantle is Layer 3 of a 9-layer enterprise AI security platform. This repository ships the production-quality reference implementation: a Chrome extension that intercepts AI prompts in the browser, a FastAPI backend that ingests events into Supabase, and a Next.js security operations dashboard.

---

## Why this exists

Enterprises are bleeding sensitive data into AI tools every day. Employees paste AWS credentials, database connection strings, source code, customer PII, and unreleased product plans into chat boxes — and nobody is watching. Traditional DLP tools were built for email and Slack; they cannot see what happens between the keystroke and the AI request. Mantle watches that surface and gives the security team the same dashboard CrowdStrike gave them for endpoints.

---

## What you get

- **Three-tier detection pipeline.** Microsecond regex tier, millisecond on-device ML tier, and a server-side LLM tier for ambiguous cases. False-positive rate target < 2 % on normal enterprise text.
- **Semantic redaction, not just blocking.** Replaces sensitive substrings with `[REDACTED: TYPE]` placeholders so the employee's underlying question still gets answered.
- **Educational pop-ups.** Inline warnings explain *why* a value is sensitive — turning every detection into a security-awareness moment.
- **Honeytoken injection.** When an employee overrides a warning, we silently inject a decoy credential. If it ever appears in a breach corpus, you know which session leaked it.
- **Shadow AI discovery.** Inventory every AI tool your employees touch — authorized or not — without buying a separate CASB.
- **Privacy-first by design.** Raw secrets *never* leave the browser. The backend stores only SHA-256 hashes and redacted snippets.
- **Open source.** Audit every line of detection logic. Self-host or use the managed service.

---

## Repository layout

```
mantle/
├── extension/                # Chrome MV3 extension (JavaScript)
├── backend/                  # FastAPI service (Python 3.11)
├── dashboard/                # Next.js 14 App Router (TypeScript)
├── docs/                     # Architecture, deployment, enterprise guides
├── research/                 # Public security research experiments
└── .github/workflows/        # CI: lint + test for each component
```

---

## Quick start (5 minutes)

### 1. Run the backend

```bash
cd backend
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env       # then fill in SUPABASE_* and ANTHROPIC_API_KEY
uvicorn main:app --reload --port 8000
```

### 2. Run the dashboard

```bash
cd dashboard
npm install
cp .env.example .env.local # then fill in NEXT_PUBLIC_SUPABASE_*
npm run dev                # http://localhost:3000
```

### 3. Load the extension

1. Visit `chrome://extensions`, toggle Developer mode on.
2. Click **Load unpacked** and choose `extension/`.
3. Open **Settings** for Mantle in the extension and paste your org ID + JWT.

---

## One-click deploy

| Component | Target | Button |
| --- | --- | --- |
| Backend | Railway | *deploy via `backend/railway.json` template* |
| Dashboard | Vercel | *deploy via `dashboard/` — env vars listed in `.env.example`* |
| Database | Supabase | *run `backend/supabase/migrations/*.sql`* |

See `docs/deployment.md` for the full walkthrough.

---

## Detection coverage (Tier 1)

| Category | Patterns covered |
| --- | --- |
| Cloud credentials | AWS access keys, AWS secret keys (context-aware), Azure storage connection strings |
| Database credentials | PostgreSQL, MySQL, MongoDB, Redis connection URIs |
| Cryptographic keys | RSA/EC/OpenSSH/DSA/PGP private key blocks |
| Access tokens | GitHub classic + fine-grained PATs, GitHub OAuth tokens, Slack tokens, JWT |
| API keys | Stripe live + restricted, SendGrid, Twilio, OpenAI, Anthropic, Google |
| Payment / financial | Visa, Mastercard, Amex (Luhn-validated) |
| Identity / PII | SSN (with rejection of invalid prefixes) |
| Internal infrastructure | RFC1918 IP space (context-required) |
| Source-code leaks | `.env` assignments with secret keywords, hard-coded credentials |

Tier 2 (on-device ML) catches novel formats and proprietary internal data. Tier 3 (Claude Haiku) classifies ambiguous content — never raw confirmed secrets.

---

## Security & privacy posture

- TLS 1.3 only. The extension refuses to talk to the backend over HTTP unless the URL is `localhost`.
- Row Level Security enforced in Postgres as the second line of defense; every Supabase query is also gated by JWT validation in the backend.
- No event data is ever used to train any AI model. Anthropic API calls are configured for non-training use.
- Default retention 90 days, configurable per organization.
- See `SECURITY.md` for responsible disclosure.

---

## Development

```bash
# Extension tests
cd extension && node --test tests/*.test.js

# Backend tests
cd backend && source .venv/bin/activate && pytest -q

# Dashboard typecheck
cd dashboard && npm run typecheck
```

---

## License

[MIT](LICENSE). We ship open source because enterprise security teams should not have to trust a black box.
