// Semantic redaction engine. Replaces sensitive substrings in user input
// with structured [REDACTED: TYPE] placeholders so the AI tool can still
// answer the underlying question. This is the primary product differentiator
// against simple "block everything" DLP tools.
(function attachRedaction(globalScope) {
  function redactFindings(text, findings) {
    if (!findings || findings.length === 0) return { redacted: text, applied: [] };

    const sorted = [...findings].sort((a, b) => b.start - a.start);
    const applied = [];
    let out = text;

    for (const f of sorted) {
      const placeholder = `[REDACTED: ${f.redactionTag || f.category.toUpperCase()}]`;
      out = `${out.slice(0, f.start)}${placeholder}${out.slice(f.end)}`;
      applied.push({ id: f.id, label: f.label, placeholder, originalLength: f.end - f.start });
    }

    return { redacted: out, applied };
  }

  // For Tier 3 LLM responses that come with a suggested_redaction string,
  // trust the model's redaction since it has full semantic context.
  function applyLlmRedaction(originalText, suggested) {
    if (typeof suggested === 'string' && suggested.length > 0) {
      return { redacted: suggested, applied: [{ source: 'llm', placeholder: '[REDACTED]' }] };
    }
    return { redacted: originalText, applied: [] };
  }

  // Snippet that is safe to send to the backend - never contains raw values.
  function safeSnippet(redactedText, max = 200) {
    if (!redactedText) return '';
    const trimmed = redactedText.replace(/\s+/g, ' ').trim();
    return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1)}…`;
  }

  globalScope.MantleRedaction = { redactFindings, applyLlmRedaction, safeSnippet };
})(typeof self !== 'undefined' ? self : globalThis);
