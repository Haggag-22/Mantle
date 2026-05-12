# Enterprise setup

This page describes the rollout pattern that worked for Koi Security
(which Palo Alto Networks acquired for $400 M in 2026) and that we
recommend for Mantle customers.

## Phase 0: Sponsor & scope (week 1)

- Identify a sponsor in Information Security (CISO or Director of
  Security Engineering).
- Decide on rollout scope: pilot team (10–50 engineers), single
  department, or whole company.
- Confirm data residency: US, EU, or APAC Supabase region.
- Confirm retention: 30 / 60 / 90 / 180 days (set in
  `organizations.settings.retention_days`).

## Phase 1: Pilot (weeks 2–3)

- Deploy Mantle to a sandbox tenant.
- Onboard the pilot group manually via the extension's options page.
- Run for one week with **all actions set to "warn"** (no hard blocks).
  This gives you a baseline of how often employees would have been
  blocked.
- Review false-positive rate together with the pilot group. Target
  < 2 % on normal enterprise text.

## Phase 2: Tune policies (week 4)

- Move credentials, PII, and PHI to "block".
- Keep source code and business-sensitive content on "warn" with
  redaction enabled.
- Decide on override policy. Most enterprises start with override
  *allowed* (with honeytoken injection) and tighten over time.

## Phase 3: Org-wide rollout (weeks 5–6)

- Push the extension via your MDM as a managed/required extension.
- Bake the org ID and a per-employee JWT into the managed policy file
  so employees do not have to manually configure anything.
- Notify all employees with a short FAQ. Many teams co-publish with the
  Security Awareness team.

## Compliance evidence

The dashboard's **Reports** page exports CSVs that satisfy the common
audit questions:

- SOC 2 CC6.6: monitoring of sensitive-data movement to third parties.
- ISO 27001 A.13.2: information transfer controls.
- HIPAA §164.308(a)(5): security awareness and training (the
  educational popup itself is part of the evidence trail).

## Procurement notes

For procurement teams, the most common questions and our standard
answers:

- **"Where is data stored?"** Supabase Postgres in your chosen region.
  Encrypted at rest by Supabase, encrypted in transit via TLS 1.3.
- **"Do you train on our data?"** No. Anthropic API calls are
  configured for non-training use, and we hold no training contracts
  with any LLM provider.
- **"What if Anthropic is breached?"** They never see raw confirmed
  secrets — only ambiguous content that Tier 2 flagged for human-level
  review.
- **"Can we self-host?"** Yes. See `docs/deployment.md` — the entire
  product is open source.
