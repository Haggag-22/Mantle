// Mantle three-tier detection orchestrator.
//
// Decision matrix from the spec:
//   Tier 1 match (regex, any severity)        -> HARD BLOCK + alert
//   Tier 2 high confidence (>0.85)            -> HARD BLOCK + alert
//   Tier 2 medium confidence (0.72-0.85)      -> Trigger Tier 3 -> wait
//   Tier 3 is_sensitive=true, conf>0.8        -> HARD BLOCK + alert
//   Tier 3 is_sensitive=true, conf 0.6-0.8    -> SOFT WARN + redaction
//   Tier 3 is_sensitive=false                 -> ALLOW + telemetry
(function attachDetector(globalScope) {
  const log = (globalScope.MantleLogger || (() => ({ debug() {}, info() {}, warn() {} })))('detector');

  const ACTION = {
    BLOCK: 'block',
    WARN: 'warn',
    ALLOW: 'allow',
  };

  async function sha256(text) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const enc = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    return `fallback_${hash}`;
  }

  // Inspect a text blob and return a decision package the caller (content
  // script) uses to drive the UI: block, warn, or allow.
  //
  //   inspect(text, { tool, url, source: 'paste'|'submit' })
  //     -> {
  //          action: 'block' | 'warn' | 'allow',
  //          tier: 1 | 2 | 3,
  //          findings: [...],          // Tier 1 hits
  //          tier2: {available, ...},  // Tier 2 result
  //          tier3: { ... } | null,    // Tier 3 result when invoked
  //          redaction: { redacted, applied },
  //          contentHash, contentLength, contentSnippet,
  //          category, severity, confidence,
  //        }
  async function inspect(text, ctx = {}) {
    const baseResult = {
      action: ACTION.ALLOW,
      tier: 0,
      findings: [],
      tier2: { available: false },
      tier3: null,
      redaction: { redacted: text, applied: [] },
      contentHash: null,
      contentLength: text ? text.length : 0,
      contentSnippet: '',
      category: 'safe',
      severity: 'low',
      confidence: 0,
      tool: ctx.tool || null,
      url: ctx.url || null,
      source: ctx.source || 'unknown',
    };

    if (!text || text.length === 0) return baseResult;

    baseResult.contentHash = await sha256(text);

    // Tier 1 ------------------------------------------------------------------
    const findings = (globalScope.MantleTier1 && globalScope.MantleTier1.scan(text)) || [];
    if (findings.length > 0) {
      const top = highestSeverity(findings);
      const redaction = globalScope.MantleRedaction.redactFindings(text, findings);
      return {
        ...baseResult,
        action: ACTION.BLOCK,
        tier: 1,
        findings,
        redaction,
        contentSnippet: globalScope.MantleRedaction.safeSnippet(redaction.redacted),
        category: top.category,
        severity: top.severity,
        confidence: 1,
      };
    }

    // Tier 2 ------------------------------------------------------------------
    let tier2 = { available: false };
    try {
      if (globalScope.MantleTier2) {
        tier2 = await globalScope.MantleTier2.classify(text);
      }
    } catch (err) {
      log.warn('tier2_error', err && err.message);
    }

    if (tier2.available) {
      if (tier2.decision === 'high_confidence_sensitive') {
        return {
          ...baseResult,
          action: ACTION.BLOCK,
          tier: 2,
          tier2,
          contentSnippet: globalScope.MantleRedaction.safeSnippet(text),
          category: tier2.category,
          severity: tier2.severity,
          confidence: tier2.similarity,
        };
      }
      if (tier2.decision === 'ambiguous_escalate_tier3') {
        const tier3 = await tier3Classify(text, ctx);
        if (tier3) {
          return makeTier3Result(baseResult, text, tier2, tier3);
        }
        // No tier3 available - degrade to soft warn.
        return {
          ...baseResult,
          action: ACTION.WARN,
          tier: 2,
          tier2,
          contentSnippet: globalScope.MantleRedaction.safeSnippet(text),
          category: tier2.category,
          severity: tier2.severity,
          confidence: tier2.similarity,
        };
      }
    }

    return {
      ...baseResult,
      tier: tier2.available ? 2 : 0,
      tier2,
      contentSnippet: globalScope.MantleRedaction.safeSnippet(text),
    };
  }

  async function tier3Classify(text, ctx) {
    if (!globalScope.MantleApiClient) return null;
    try {
      const res = await globalScope.MantleApiClient.classify(text, ctx.tool || ctx.url || null);
      if (!res || !res.ok || !res.data) return null;
      return res.data;
    } catch (err) {
      log.warn('tier3_failed', err && err.message);
      return null;
    }
  }

  function makeTier3Result(base, text, tier2, tier3) {
    const redaction = globalScope.MantleRedaction.applyLlmRedaction(text, tier3.suggested_redaction);
    const snippet = globalScope.MantleRedaction.safeSnippet(redaction.redacted || text);

    if (tier3.is_sensitive && tier3.confidence > 0.8) {
      return {
        ...base,
        action: ACTION.BLOCK,
        tier: 3,
        tier2,
        tier3,
        redaction,
        contentSnippet: snippet,
        category: tier3.category || tier2.category,
        severity: tier3.severity || tier2.severity,
        confidence: tier3.confidence,
      };
    }
    if (tier3.is_sensitive && tier3.confidence >= 0.6) {
      return {
        ...base,
        action: ACTION.WARN,
        tier: 3,
        tier2,
        tier3,
        redaction,
        contentSnippet: snippet,
        category: tier3.category || tier2.category,
        severity: tier3.severity || 'medium',
        confidence: tier3.confidence,
      };
    }

    return {
      ...base,
      action: ACTION.ALLOW,
      tier: 3,
      tier2,
      tier3,
      contentSnippet: snippet,
      category: 'safe',
      severity: 'low',
      confidence: tier3.confidence || 0,
    };
  }

  function highestSeverity(findings) {
    const rank = { critical: 4, high: 3, medium: 2, low: 1 };
    return findings.reduce((acc, f) => (rank[f.severity] > rank[acc.severity] ? f : acc));
  }

  globalScope.MantleDetector = { inspect, ACTION, sha256 };
})(typeof self !== 'undefined' ? self : globalThis);
