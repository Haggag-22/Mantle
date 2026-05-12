# Architecture

Mantle Layer 3 is split across three components that together
deliver real-time DLP for AI tools.

```
+--------------------+        +-------------------+        +----------------------+
|  Chrome Extension  | -----> |  FastAPI Backend  | -----> |  Supabase Postgres   |
|   (MV3, JS)        |  HTTPS |   (Python 3.11)   |  REST  |  + Realtime + Auth   |
+---------+----------+        +---------+---------+        +----------+-----------+
          |                             ^                              |
          | Anthropic Claude Haiku      |                              | Realtime stream
          | (Tier 3 only)               |                              |
          v                             |                              v
   +-------------+                      |                  +-----------------------+
   |  ONNX MiniLM | (Tier 2, local)     |                  |   Next.js Dashboard   |
   +-------------+                      |                  |   (Vercel)            |
                                        +------------------+                       |
                                                           +-----------------------+
```

## Detection pipeline

The detection engine in the extension is a strict three-tier funnel.
Each tier is fast and cheap; we only escalate when the previous tier
returns ambiguous results.

| Tier | Runs in | Typical latency | What it catches |
| --- | --- | --- | --- |
| 1. Regex | Browser | 1–5 µs per pattern | Mathematically unambiguous secrets |
| 2. ML embeddings | Browser (ONNX) | 10–50 ms | Novel formats, internal proprietary content |
| 3. LLM classifier | Backend (Anthropic Claude Haiku) | 100–500 ms | Semantically ambiguous content |

### Decision matrix

```
Tier 1 match (regex, any severity)        -> HARD BLOCK + alert
Tier 2 high confidence (>0.85)            -> HARD BLOCK + alert
Tier 2 medium confidence (0.72–0.85)      -> Trigger Tier 3 → wait
Tier 3 is_sensitive=true, conf>0.8        -> HARD BLOCK + alert
Tier 3 is_sensitive=true, conf 0.6–0.8    -> SOFT WARN + redaction
Tier 3 is_sensitive=false                 -> ALLOW + telemetry
```

### Why ONNX (not Chrome built-in AI)

Chrome's built-in Prompt API is experimental and only available in
Chrome Canary. Enterprises pin browser versions; we need a runtime that
works everywhere. ONNX Runtime Web ships a quantized MiniLM model that
runs entirely client-side with no external network calls.

### Why Claude Haiku (not GPT-4o-mini)

- Sub-200 ms typical latency.
- Lower per-token cost.
- Anthropic's data usage policy is friendlier for enterprise privacy
  review.
- We *only* call Tier 3 on content Tier 2 flagged as ambiguous, so the
  irony of "send secrets to an AI to detect secrets" is avoided by
  construction.

## Privacy contract

The extension is the only component that ever sees raw user input.
Before any data leaves the browser:

1. The detector computes a SHA-256 of the original text.
2. Sensitive substrings are replaced with `[REDACTED: TYPE]`
   placeholders.
3. The first 200 chars of the *redacted* text become the
   `content_snippet`.
4. The backend's Pydantic model has a defensive validator that rejects
   alerts where the snippet still looks like a raw credential.

Result: a database breach of Mantle exposes hashes and redacted
snippets only — never plaintext secrets.

## Row Level Security

`alert_events`, `users`, `detection_policies`, `honeytokens`,
`shadow_ai_visits`, and `audit_log` all have RLS enabled. The helper
functions `public.current_org_id()` and `public.current_is_admin()`
define the scoping rules. Even if the backend has a bug, Postgres will
not allow Org A to read Org B's data.

## Real-time dashboard

The dashboard subscribes to INSERTs on `alert_events` via Supabase
Realtime. The migration adds `alert_events` to the
`supabase_realtime` publication. The dashboard's
`<LiveEventFeed>` component opens a single channel per user session.
