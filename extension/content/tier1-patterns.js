// Mantle Tier 1 pattern library.
//
// Each entry below is a mathematically unambiguous indicator of sensitive
// content - patterns that match almost exclusively true positives. Tier 1
// runs on every keystroke and paste event in microseconds.
//
// To add a new pattern: keep false-positive risk near zero. Anything
// ambiguous (e.g. plain 40-char hex strings) MUST set requiresContext: true
// so the engine demands a corroborating keyword before firing.
(function attachTier1(globalScope) {
  const TIER1_PATTERNS = {
    aws_access_key: {
      pattern: /\bAKIA[0-9A-Z]{16}\b/g,
      severity: 'critical',
      category: 'cloud_credential',
      label: 'AWS Access Key ID',
      redactionTag: 'AWS_ACCESS_KEY_ID',
    },
    aws_secret_key: {
      pattern: /\b[A-Za-z0-9/+=]{40}\b/g,
      severity: 'critical',
      category: 'cloud_credential',
      label: 'AWS Secret Access Key',
      requiresContext: true,
      contextKeywords: ['aws', 'secret', 'access', 'amazonaws'],
      redactionTag: 'AWS_SECRET_ACCESS_KEY',
    },

    rsa_private_key: {
      pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
      severity: 'critical',
      category: 'cryptographic_key',
      label: 'Private Key',
      redactionTag: 'PRIVATE_KEY',
    },
    pgp_private_key: {
      pattern: /-----BEGIN PGP PRIVATE KEY BLOCK-----[\s\S]*?-----END PGP PRIVATE KEY BLOCK-----/g,
      severity: 'critical',
      category: 'cryptographic_key',
      label: 'PGP Private Key',
      redactionTag: 'PGP_PRIVATE_KEY',
    },

    github_pat_classic: {
      pattern: /\bghp_[A-Za-z0-9]{36}\b/g,
      severity: 'critical',
      category: 'access_token',
      label: 'GitHub Personal Access Token',
      redactionTag: 'GITHUB_PAT',
    },
    github_pat_fine: {
      pattern: /\bgithub_pat_[A-Za-z0-9_]{82}\b/g,
      severity: 'critical',
      category: 'access_token',
      label: 'GitHub Fine-Grained PAT',
      redactionTag: 'GITHUB_PAT',
    },
    github_oauth: {
      pattern: /\bgho_[A-Za-z0-9]{36}\b/g,
      severity: 'critical',
      category: 'access_token',
      label: 'GitHub OAuth Token',
      redactionTag: 'GITHUB_OAUTH_TOKEN',
    },
    slack_token: {
      pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,48}\b/g,
      severity: 'critical',
      category: 'access_token',
      label: 'Slack Token',
      redactionTag: 'SLACK_TOKEN',
    },
    stripe_live_key: {
      pattern: /\bsk_live_[A-Za-z0-9]{24,}\b/g,
      severity: 'critical',
      category: 'payment_credential',
      label: 'Stripe Live Secret Key',
      redactionTag: 'STRIPE_LIVE_KEY',
    },
    stripe_restricted: {
      pattern: /\brk_live_[A-Za-z0-9]{24,}\b/g,
      severity: 'critical',
      category: 'payment_credential',
      label: 'Stripe Restricted Key',
      redactionTag: 'STRIPE_RESTRICTED_KEY',
    },
    sendgrid_api_key: {
      pattern: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'SendGrid API Key',
      redactionTag: 'SENDGRID_API_KEY',
    },
    twilio_account_sid: {
      pattern: /\bAC[a-f0-9]{32}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'Twilio Account SID',
      redactionTag: 'TWILIO_ACCOUNT_SID',
    },
    twilio_auth_token: {
      pattern: /\b[a-f0-9]{32}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'Twilio Auth Token',
      requiresContext: true,
      contextKeywords: ['twilio'],
      redactionTag: 'TWILIO_AUTH_TOKEN',
    },
    openai_api_key: {
      pattern: /\bsk-(?!ant-)(?:proj-)?[A-Za-z0-9_-]{20,}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'OpenAI API Key',
      redactionTag: 'OPENAI_API_KEY',
    },
    anthropic_api_key: {
      pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'Anthropic API Key',
      redactionTag: 'ANTHROPIC_API_KEY',
    },
    google_api_key: {
      pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
      severity: 'high',
      category: 'api_key',
      label: 'Google API Key',
      redactionTag: 'GOOGLE_API_KEY',
    },
    azure_connection_string: {
      pattern: /DefaultEndpointsProtocol=https;AccountName=[^;]+;AccountKey=[A-Za-z0-9+/=]{60,}/g,
      severity: 'critical',
      category: 'cloud_credential',
      label: 'Azure Storage Connection String',
      redactionTag: 'AZURE_STORAGE_CONNECTION_STRING',
    },

    postgres_uri: {
      pattern: /postgres(?:ql)?:\/\/[^\s:"'@]+:[^\s@"']+@[^\s"'?,;!]+/gi,
      severity: 'critical',
      category: 'database_credential',
      label: 'PostgreSQL Connection String',
      redactionTag: 'POSTGRESQL_CONNECTION_STRING',
    },
    mysql_uri: {
      pattern: /mysql:\/\/[^\s:"'@]+:[^\s@"']+@[^\s"'?,;!]+/gi,
      severity: 'critical',
      category: 'database_credential',
      label: 'MySQL Connection String',
      redactionTag: 'MYSQL_CONNECTION_STRING',
    },
    mongodb_uri: {
      pattern: /mongodb(?:\+srv)?:\/\/[^\s:"'@]+:[^\s@"']+@[^\s"'?,;!]+/gi,
      severity: 'critical',
      category: 'database_credential',
      label: 'MongoDB Connection String',
      redactionTag: 'MONGODB_CONNECTION_STRING',
    },
    redis_uri: {
      pattern: /redis:\/\/[^\s:"']*:[^\s@"']+@[^\s"'?,;!]+/gi,
      severity: 'high',
      category: 'database_credential',
      label: 'Redis Connection String',
      redactionTag: 'REDIS_CONNECTION_STRING',
    },

    jwt_token: {
      pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
      severity: 'high',
      category: 'auth_token',
      label: 'JWT Token',
      redactionTag: 'JWT_TOKEN',
    },

    internal_ip_private_a: {
      pattern: /\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g,
      severity: 'medium',
      category: 'internal_network',
      label: 'Internal IP Address (10.x)',
      requiresContext: true,
      contextKeywords: ['server', 'host', 'internal', 'database', 'db', 'prod', 'staging', 'kubernetes', 'k8s', 'service'],
      redactionTag: 'INTERNAL_IP',
    },
    internal_ip_private_b: {
      pattern: /\b192\.168\.\d{1,3}\.\d{1,3}\b/g,
      severity: 'medium',
      category: 'internal_network',
      label: 'Internal IP Address (192.168.x)',
      requiresContext: true,
      contextKeywords: ['server', 'host', 'internal', 'database', 'db', 'router', 'gateway'],
      redactionTag: 'INTERNAL_IP',
    },
    internal_ip_private_c: {
      pattern: /\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b/g,
      severity: 'medium',
      category: 'internal_network',
      label: 'Internal IP Address (172.16-31.x)',
      requiresContext: true,
      contextKeywords: ['server', 'host', 'internal', 'database', 'docker', 'container'],
      redactionTag: 'INTERNAL_IP',
    },

    credit_card_visa: {
      pattern: /\b4[0-9]{12}(?:[0-9]{3})?\b/g,
      severity: 'critical',
      category: 'pii_financial',
      label: 'Visa Credit Card Number',
      luhnCheck: true,
      redactionTag: 'CREDIT_CARD',
    },
    credit_card_mastercard: {
      pattern: /\b5[1-5][0-9]{14}\b/g,
      severity: 'critical',
      category: 'pii_financial',
      label: 'Mastercard Number',
      luhnCheck: true,
      redactionTag: 'CREDIT_CARD',
    },
    credit_card_amex: {
      pattern: /\b3[47][0-9]{13}\b/g,
      severity: 'critical',
      category: 'pii_financial',
      label: 'American Express Card Number',
      luhnCheck: true,
      redactionTag: 'CREDIT_CARD',
    },
    ssn: {
      pattern: /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
      severity: 'critical',
      category: 'pii_identity',
      label: 'Social Security Number',
      redactionTag: 'SSN',
    },

    env_file_content: {
      pattern: /(^|\n)[A-Z][A-Z0-9_]{2,}\s*=\s*[^\s][^\n]{6,}/g,
      severity: 'high',
      category: 'source_code',
      label: 'Environment Variable Assignment',
      requiresContext: true,
      contextKeywords: ['secret', 'token', 'key', 'password', 'api', 'auth', 'private', 'access', 'credential'],
      redactionTag: 'ENV_VARIABLE',
    },
    hardcoded_password: {
      pattern: /(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[=:]\s*['"][^'"]{8,}['"]/gi,
      severity: 'high',
      category: 'source_code',
      label: 'Hardcoded Credential in Code',
      redactionTag: 'HARDCODED_CREDENTIAL',
    },
  };

  function luhnValid(numStr) {
    const digits = numStr.replace(/\D/g, '');
    if (digits.length < 13) return false;
    let sum = 0;
    let alternate = false;
    for (let i = digits.length - 1; i >= 0; i -= 1) {
      let n = parseInt(digits.charAt(i), 10);
      if (alternate) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alternate = !alternate;
    }
    return sum % 10 === 0;
  }

  function contextMatches(text, match, keywords, windowChars = 80) {
    const start = Math.max(0, match.index - windowChars);
    const end = Math.min(text.length, match.index + match[0].length + windowChars);
    const window = text.slice(start, end).toLowerCase();
    return keywords.some((k) => window.includes(k.toLowerCase()));
  }

  // Run every pattern against a text blob. Returns the list of validated matches,
  // each annotated with category, severity, label, char offsets, and the matched
  // value (kept locally only - the engine never ships raw values to the backend).
  function scan(text) {
    const findings = [];
    if (!text || text.length === 0) return findings;

    for (const [id, def] of Object.entries(TIER1_PATTERNS)) {
      const re = def.pattern;
      if (!re.global) {
        re.lastIndex = 0;
      }
      let m = re.exec(text);
      while (m !== null) {
        const value = m[0];
        let valid = true;

        if (def.luhnCheck && !luhnValid(value)) valid = false;
        if (valid && def.requiresContext) {
          valid = contextMatches(text, m, def.contextKeywords || []);
        }

        if (valid) {
          findings.push({
            id,
            category: def.category,
            severity: def.severity,
            label: def.label,
            redactionTag: def.redactionTag,
            start: m.index,
            end: m.index + value.length,
            value,
          });
        }

        if (re.lastIndex === m.index) re.lastIndex += 1;
        m = re.exec(text);
      }
      re.lastIndex = 0;
    }

    findings.sort((a, b) => a.start - b.start);
    return dedupe(findings);
  }

  function dedupe(findings) {
    const sevRank = { critical: 4, high: 3, medium: 2, low: 1 };
    // Categories listed here are container/wrapper patterns. When a more
    // specific match (e.g. anthropic_api_key) is contained inside one of
    // these, the specific match wins because it carries better labelling
    // and a more precise redaction tag.
    const containerCategories = new Set(['source_code']);
    const out = [];
    for (const f of findings) {
      const overlap = out.find((o) => !(f.end <= o.start || f.start >= o.end));
      if (!overlap) {
        out.push(f);
        continue;
      }
      if (sevRank[f.severity] > sevRank[overlap.severity]) {
        out[out.indexOf(overlap)] = f;
        continue;
      }
      if (sevRank[f.severity] === sevRank[overlap.severity]) {
        const fIsSpecific = !containerCategories.has(f.category);
        const overlapIsSpecific = !containerCategories.has(overlap.category);
        if (fIsSpecific && !overlapIsSpecific) {
          out[out.indexOf(overlap)] = f;
          continue;
        }
        if (fIsSpecific === overlapIsSpecific && f.end - f.start > overlap.end - overlap.start) {
          out[out.indexOf(overlap)] = f;
        }
      }
    }
    return out;
  }

  globalScope.MantleTier1 = { PATTERNS: TIER1_PATTERNS, scan, luhnValid };
})(typeof self !== 'undefined' ? self : globalThis);
