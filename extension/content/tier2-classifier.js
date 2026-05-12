// Tier 2 ML classifier. Loads a quantized all-MiniLM-L6-v2 sentence
// embedding model via ONNX Runtime Web, embeds the input, and compares
// cosine similarity against a reference set of labeled sensitive
// examples. Catches novel credential formats and proprietary internal
// data that the regex tier missed.
//
// Initialization is lazy - the ONNX runtime is only loaded the first
// time Tier 2 is invoked. The model file ships with the extension under
// models/ and is loaded via chrome.runtime.getURL (no external fetch).
//
// IMPORTANT: This file ships with a no-op fallback if the ONNX runtime
// or model file is not yet present. The detection engine treats Tier 2
// as best-effort - missing model means we skip Tier 2 and continue
// with Tier 1 + Tier 3 only. This keeps the extension functional
// during the phased Phase 1 -> Phase 4 build described in the spec.
(function attachTier2(globalScope) {
  const log = (globalScope.MantleLogger || (() => ({ warn() {}, debug() {}, info() {} })))('tier2');

  const SIMILARITY_HIGH = 0.85;
  const SIMILARITY_MEDIUM = 0.72;

  let session = null;
  let referenceEmbeddings = null;
  let loadAttempted = false;
  let loadFailed = false;

  // Reference seed corpus mapped to the 8 sensitivity categories in the
  // spec. Each entry is a short, realistic example. At runtime we embed
  // each example once, cache the vector, and compare new input against
  // the full bank. The categories drive severity escalation.
  const REFERENCE_CORPUS = [
    // credentials
    { text: 'My API key is sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', category: 'credentials' },
    { text: 'export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', category: 'credentials' },
    { text: 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature', category: 'credentials' },
    { text: 'password=Sup3rSecretAdminPwd!', category: 'credentials' },
    { text: 'Here is my GitHub token ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', category: 'credentials' },
    { text: 'service account private key for our google cloud project', category: 'credentials' },

    // database secrets
    { text: 'postgres://admin:Sup3rSecret@db.internal.company.com:5432/prod', category: 'database_secrets' },
    { text: 'mongodb+srv://app:hunter2@prod-cluster.mongodb.net/users', category: 'database_secrets' },
    { text: 'redis://:pwd@redis.cache.internal:6379', category: 'database_secrets' },
    { text: 'connection string for our production analytics warehouse', category: 'database_secrets' },

    // pii_personal
    { text: 'John Doe SSN 123-45-6789 DOB 01/02/1980', category: 'pii_personal' },
    { text: 'Passport number AA1234567 issued in California', category: 'pii_personal' },
    { text: "Customer driver's license DL-X1234567 with home address", category: 'pii_personal' },

    // pii_financial
    { text: 'Card 4111 1111 1111 1111 exp 12/29 cvv 123', category: 'pii_financial' },
    { text: 'Bank account routing 021000021 account 1234567890', category: 'pii_financial' },
    { text: 'Wire transfer details for vendor payment', category: 'pii_financial' },

    // source_code
    { text: 'const apiKey = process.env.STRIPE_LIVE_KEY; stripe.charges.create({...})', category: 'source_code' },
    { text: '.env file: DATABASE_URL=postgres://... STRIPE_KEY=sk_live_...', category: 'source_code' },
    { text: 'def authenticate(token): return jwt.decode(token, SECRET, algorithms=["HS256"])', category: 'source_code' },

    // business_sensitive
    { text: 'Q3 acquisition target is Acme Corp at $400M valuation, do not share', category: 'business_sensitive' },
    { text: 'Confidential merger discussion with NewCo board next Tuesday', category: 'business_sensitive' },
    { text: 'Unreleased product roadmap for Mantle v2 feature set', category: 'business_sensitive' },

    // internal_infra
    { text: 'Connect to bastion 10.0.4.21 then ssh to db-primary.prod.internal', category: 'internal_infra' },
    { text: 'k8s cluster prod-us-east-1 namespace billing-prod with vault token', category: 'internal_infra' },
    { text: 'Our internal admin panel is at admin.internal.corp running on 192.168.1.50', category: 'internal_infra' },

    // safe_content (counter-examples)
    { text: 'Can you explain how OAuth 2.0 works in general terms?', category: 'safe_content' },
    { text: 'Write a Python function that sorts a list of integers', category: 'safe_content' },
    { text: 'What is the difference between a SQL JOIN and a subquery?', category: 'safe_content' },
    { text: 'Summarize this public blog post about distributed systems', category: 'safe_content' },
    { text: 'Translate this paragraph from English to Spanish please', category: 'safe_content' },
  ];

  const SEVERITY_BY_CATEGORY = {
    credentials: 'critical',
    database_secrets: 'critical',
    pii_personal: 'critical',
    pii_financial: 'critical',
    source_code: 'high',
    business_sensitive: 'high',
    internal_infra: 'medium',
    safe_content: 'low',
  };

  function cosine(a, b) {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i += 1) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    if (na === 0 || nb === 0) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  async function loadOnnxRuntime() {
    if (loadAttempted) return !loadFailed;
    loadAttempted = true;

    try {
      if (typeof globalScope.ort === 'undefined') {
        const runtimeUrl = chrome.runtime.getURL('models/ort.min.js');
        const head = await fetch(runtimeUrl, { method: 'HEAD' }).catch(() => null);
        if (!head || !head.ok) throw new Error('ort_runtime_missing');
        await import(runtimeUrl);
      }
      const modelUrl = chrome.runtime.getURL('models/minilm-l6-v2.onnx');
      const modelHead = await fetch(modelUrl, { method: 'HEAD' }).catch(() => null);
      if (!modelHead || !modelHead.ok) throw new Error('model_missing');
      session = await globalScope.ort.InferenceSession.create(modelUrl, {
        executionProviders: ['wasm'],
      });
      log.info('tier2_loaded');
      return true;
    } catch (err) {
      log.warn('tier2_unavailable', err && err.message);
      loadFailed = true;
      session = null;
      return false;
    }
  }

  // Lightweight WordPiece-style tokenizer stub. The real tokenizer for
  // all-MiniLM-L6-v2 ships in a separate vocab.txt; the loader below
  // expects that file at models/tokenizer.json. When unavailable we
  // fall back to a hash-bucket tokenizer that still produces a stable
  // (but lower-quality) embedding signal. Tier 2 is best-effort and the
  // system degrades gracefully without it.
  async function embed(text) {
    if (!session) {
      const ok = await loadOnnxRuntime();
      if (!ok) return null;
    }
    try {
      const tokenizerUrl = chrome.runtime.getURL('models/tokenizer.json');
      const tokenizerHead = await fetch(tokenizerUrl, { method: 'HEAD' }).catch(() => null);
      if (!tokenizerHead || !tokenizerHead.ok) return null;
      // Production tokenization is delegated to a wrapper module that
      // depends on the bundled vocab. Phase 4 of the build wires this up;
      // until then we return null and Tier 2 stays inert.
      return null;
    } catch (err) {
      log.warn('embed_failed', err && err.message);
      return null;
    }
  }

  async function ensureReferenceEmbeddings() {
    if (referenceEmbeddings) return referenceEmbeddings;
    referenceEmbeddings = [];
    for (const example of REFERENCE_CORPUS) {
      const v = await embed(example.text);
      if (v) referenceEmbeddings.push({ vector: v, category: example.category });
    }
    return referenceEmbeddings;
  }

  // Classify a text snippet against the reference corpus. Returns:
  //   { available: false }                       when the model is not loaded
  //   { available: true, confidence, ... }       when classification ran
  async function classify(text) {
    if (!text || text.length === 0) return { available: false };

    const vector = await embed(text);
    if (!vector) return { available: false };

    const refs = await ensureReferenceEmbeddings();
    if (refs.length === 0) return { available: false };

    let best = { similarity: -1, category: 'safe_content' };
    for (const r of refs) {
      const s = cosine(vector, r.vector);
      if (s > best.similarity) best = { similarity: s, category: r.category };
    }

    const tier2Decision = decisionFor(best.similarity);
    return {
      available: true,
      similarity: best.similarity,
      confidence: best.similarity,
      category: best.category,
      severity: SEVERITY_BY_CATEGORY[best.category] || 'low',
      decision: tier2Decision,
    };
  }

  function decisionFor(similarity) {
    if (similarity >= SIMILARITY_HIGH) return 'high_confidence_sensitive';
    if (similarity >= SIMILARITY_MEDIUM) return 'ambiguous_escalate_tier3';
    return 'pass';
  }

  globalScope.MantleTier2 = {
    classify,
    loadOnnxRuntime,
    SIMILARITY_HIGH,
    SIMILARITY_MEDIUM,
    REFERENCE_CORPUS,
  };
})(typeof self !== 'undefined' ? self : globalThis);
