// In-page popup UI for Mantle. Pure DOM + injected stylesheet so
// nothing leaks into the host page's React/Vue/etc render tree.
//
// Surfaces an educational warning when sensitive data is detected and
// offers three explicit actions: redact-and-send, cancel, or override.
// Returns a Promise that resolves with the user's choice.
(function attachPopupUi(globalScope) {
  const STYLE_ID = 'mantle-style';
  const ROOT_ID = 'mantle-root';

  const CATEGORY_COPY = {
    cloud_credential: {
      title: 'Cloud credential detected',
      message:
        'This value grants access to your cloud environment. If an AI provider is breached, attackers gain access to your infrastructure.',
    },
    database_credential: {
      title: 'Database connection string detected',
      message:
        'This connection string contains a username and password that grants direct access to a database. Sharing it with an external AI tool is a major exposure.',
    },
    cryptographic_key: {
      title: 'Private key detected',
      message:
        'Private keys are extremely sensitive. They allow signing, decryption, or impersonation. They should never be shared with third-party AI tools.',
    },
    access_token: {
      title: 'Access token detected',
      message:
        'This token authenticates as you or as a service. Sharing it gives whoever receives it the same privileges.',
    },
    api_key: {
      title: 'API key detected',
      message:
        'This key authorizes API calls and is billed to your organization. Sharing it can lead to abuse, fraud, or data exfiltration.',
    },
    payment_credential: {
      title: 'Payment credential detected',
      message:
        'Stripe live keys allow real money movement. This should never leave your trusted environment.',
    },
    pii_financial: {
      title: 'Financial PII detected',
      message:
        'Credit card numbers and bank details are regulated under PCI DSS. Sharing them with an AI tool may violate compliance.',
    },
    pii_identity: {
      title: 'Personal identity information detected',
      message:
        'SSNs and similar identifiers are tightly regulated. They must not be sent to third-party AI tools.',
    },
    internal_network: {
      title: 'Internal network detail detected',
      message:
        'Internal IPs and hostnames map your infrastructure. Adversaries combine these into attack paths if they leak.',
    },
    source_code: {
      title: 'Sensitive source code detected',
      message:
        'This code appears to contain secrets, credentials, or proprietary internal logic that should not leave your environment.',
    },
    auth_token: {
      title: 'Authentication token detected',
      message:
        'JWTs and bearer tokens authenticate as a user or service. Even short-lived tokens should not be sent to AI tools.',
    },
    business_sensitive: {
      title: 'Business-sensitive content detected',
      message:
        'This content looks like confidential business material - M&A, unreleased products, or strategic plans.',
    },
    customer_data: {
      title: 'Customer data detected',
      message:
        'Sharing customer data with external AI tools may breach your DPA or privacy obligations.',
    },
    phi: {
      title: 'Protected health information detected',
      message:
        'PHI is regulated under HIPAA. Sharing it with consumer AI tools is a violation of patient privacy.',
    },
    safe: {
      title: 'Possibly sensitive content',
      message: 'Mantle flagged this prompt for review.',
    },
  };

  const SEVERITY_BADGE = {
    critical: { label: 'Critical', color: '#dc2626' },
    high: { label: 'High', color: '#ea580c' },
    medium: { label: 'Medium', color: '#ca8a04' },
    low: { label: 'Low', color: '#6b7280' },
  };

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const link = document.createElement('link');
    link.id = STYLE_ID;
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('content/popup.css');
    (document.head || document.documentElement).appendChild(link);
  }

  function close() {
    const root = document.getElementById(ROOT_ID);
    if (root && root.parentNode) root.parentNode.removeChild(root);
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style' && typeof v === 'object') {
        Object.assign(node.style, v);
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'class') {
        node.className = v;
      } else if (k === 'text') {
        node.textContent = v;
      } else {
        node.setAttribute(k, v);
      }
    }
    for (const c of [].concat(children)) {
      if (c == null) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  // show(result, { allowOverride: boolean }) -> Promise<'redact' | 'cancel' | 'override'>
  function show(result, options = {}) {
    ensureStyles();
    close();

    const copy = CATEGORY_COPY[result.category] || CATEGORY_COPY.safe;
    const badge = SEVERITY_BADGE[result.severity] || SEVERITY_BADGE.low;
    const findingsLabel =
      result.findings && result.findings.length > 0
        ? result.findings.map((f) => f.label).join(', ')
        : (result.tier3 && result.tier3.category) || result.category;

    return new Promise((resolve) => {
      const onChoice = (choice) => {
        close();
        resolve(choice);
      };

      let overrideClickCount = 0;
      let overrideBtn;

      const root = el('div', { id: ROOT_ID, class: 'mai-root', role: 'dialog', 'aria-modal': 'true' }, [
        el('div', { class: 'mai-backdrop', onclick: () => onChoice('cancel') }),
        el('div', { class: 'mai-panel', 'aria-labelledby': 'mai-title' }, [
          el('div', { class: 'mai-header' }, [
            el('div', { class: 'mai-brand' }, [
              el('div', { class: 'mai-logo', text: 'S' }),
              el('div', { class: 'mai-brand-text' }, [
                el('div', { class: 'mai-brand-name', text: 'Mantle' }),
                el('div', { class: 'mai-brand-sub', text: 'Employee AI Protection' }),
              ]),
            ]),
            el('span', { class: 'mai-badge', style: { background: badge.color }, text: badge.label }),
          ]),
          el('h2', { id: 'mai-title', class: 'mai-title', text: copy.title }),
          el('p', { class: 'mai-detected', text: `Detected: ${findingsLabel}` }),
          el('p', { class: 'mai-msg', text: copy.message }),
          result.redaction && result.redaction.redacted && result.redaction.redacted !== result.contentSnippet
            ? el('div', { class: 'mai-redaction' }, [
                el('div', { class: 'mai-redaction-label', text: 'We can send this redacted version instead:' }),
                el('pre', { class: 'mai-redaction-text', text: truncate(result.redaction.redacted, 600) }),
              ])
            : null,
          el('div', { class: 'mai-actions' }, [
            el(
              'button',
              {
                class: 'mai-btn mai-btn-primary',
                type: 'button',
                onclick: () => onChoice('redact'),
              },
              'Send redacted version',
            ),
            el(
              'button',
              {
                class: 'mai-btn mai-btn-secondary',
                type: 'button',
                onclick: () => onChoice('cancel'),
              },
              "Don't send this",
            ),
            options.allowOverride
              ? (overrideBtn = el(
                  'button',
                  {
                    class: 'mai-btn mai-btn-danger',
                    type: 'button',
                    onclick: () => {
                      overrideClickCount += 1;
                      if (overrideClickCount === 1) {
                        overrideBtn.textContent = 'Click again to confirm override';
                      } else {
                        onChoice('override');
                      }
                    },
                  },
                  'Override and send anyway',
                ))
              : null,
          ]),
          el('div', { class: 'mai-footer' }, [
            el('div', { class: 'mai-tier', text: `Tier ${result.tier} detection · confidence ${(result.confidence * 100).toFixed(0)}%` }),
            el('div', { class: 'mai-trust', text: 'Inspected locally - sensitive values never leave your browser.' }),
          ]),
        ]),
      ]);

      const host = document.body || document.documentElement;
      host.appendChild(root);
    });
  }

  function truncate(s, n) {
    if (!s) return '';
    return s.length <= n ? s : `${s.slice(0, n - 1)}…`;
  }

  // Lightweight non-blocking toast for telemetry-only events (allowed paths).
  function toast(message, severity = 'low') {
    ensureStyles();
    const badge = SEVERITY_BADGE[severity] || SEVERITY_BADGE.low;
    const node = el('div', { class: 'mai-toast', style: { borderLeftColor: badge.color } }, [
      el('span', { class: 'mai-toast-dot', style: { background: badge.color } }),
      el('span', { class: 'mai-toast-text', text: message }),
    ]);
    document.body.appendChild(node);
    setTimeout(() => {
      node.classList.add('mai-toast-leave');
      setTimeout(() => node.parentNode && node.parentNode.removeChild(node), 300);
    }, 4000);
  }

  globalScope.MantlePopupUI = { show, toast, close };
})(typeof self !== 'undefined' ? self : globalThis);
