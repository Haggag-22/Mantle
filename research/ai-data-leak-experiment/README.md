# Research experiment: How much sensitive data do employees leak into AI tools?

This experiment is the Mantle equivalent of Koi Security's
breakthrough research from 2025 — a public, reproducible measurement
that makes the abstract problem ("employees leak data into AI tools")
concrete enough to share on Hacker News and LinkedIn.

## Hypothesis

A random sample of 100 mid-size engineering teams will have at least
one employee paste sensitive data (credential, PII, or proprietary
source) into ChatGPT/Claude/Gemini every working day.

## Method

1. Recruit 100 volunteer organizations via the Mantle early-access
   program.
2. Deploy Mantle in **detect-and-log only mode** (no blocking).
3. Record telemetry for 30 calendar days.
4. Anonymize and aggregate findings:
   - Total events per org-week.
   - Breakdown by category (credential / PII / source / business).
   - Breakdown by AI tool.
   - Department-level patterns (engineering vs marketing vs legal).

## Privacy controls

- Raw text is never collected. Only hashes, redacted snippets, and
  category labels.
- Org names are never published. Aggregate statistics only.
- Each participating org gets a private report alongside the public
  paper.

## Expected output

- A short paper (~10 pages) released as a PDF and a blog post.
- A live dashboard at `https://research.mantle.dev/ai-leak-2026`
  that anyone can explore.
- Open dataset (aggregated, k-anonymized) released under CC-BY 4.0 for
  other researchers.

## Code

The analysis pipeline lives in `analysis/`:

- `analysis/ingest.py` — pulls telemetry from the Mantle API.
- `analysis/aggregate.py` — bucketizes by category, tool, department.
- `analysis/charts.py` — produces the figures used in the paper.

(These scripts will be added during Phase 6 of the build per the
spec.)
