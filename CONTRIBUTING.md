# Contributing to Mantle

Thanks for considering a contribution. Mantle ships open source on
purpose: enterprise security teams audit every line of our detection
logic before they trust us, and we want them to keep doing exactly that.

## Quick guide

1. Fork the repo and create a topic branch from `main`.
2. Run the full test suite locally before opening a PR.
3. Sign your commits (`git commit -s`).
4. Open a PR with a clear description of the change and the motivation.

## Where to add new detection patterns

The Tier 1 pattern library lives in
`extension/content/tier1-patterns.js`. Every new pattern MUST come with:

- A corresponding entry in the `TIER1_PATTERNS` object (with severity,
  category, label, redactionTag, and optionally requiresContext +
  contextKeywords).
- A test in `extension/tests/tier1-patterns.test.js` covering at least
  one true positive and one true negative.
- Documentation in `docs/detection-patterns.md` explaining the pattern
  and its false-positive risk.

Patterns with a false-positive risk above ~5 % on enterprise text MUST
set `requiresContext: true` to suppress matches without a corroborating
keyword.

## Coding standards

- JavaScript (extension): ESLint + Prettier. Run `npm run lint` before
  pushing.
- TypeScript (dashboard): strict mode is on. Run `npm run typecheck`.
- Python (backend): black + isort + ruff + mypy. Run `pytest -q`.

## Commit style

We use the conventional-commits subset:

- `feat(extension): add Square API key pattern`
- `fix(backend): handle empty Claude response`
- `chore(ci): bump action versions`

## Code of conduct

Be excellent to each other. Harassment of any kind is grounds for
removal from the project.
