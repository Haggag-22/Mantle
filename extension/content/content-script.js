// Mantle content script - the main entry point that runs in every
// supported AI tool tab. Responsibilities:
//   1. Find the prompt input element for the current AI tool.
//   2. Intercept paste events and Enter-key submissions before they leave
//      the page.
//   3. Run the three-tier detector, drive the educational popup, and
//      apply redaction / honeytoken / override flows.
//   4. Ship a sanitized alert event to the backend (and console-log it
//      during Phase 1 development).
//   5. Track Shadow AI discovery: any visit to a known AI tool gets
//      logged for the security team's inventory view.
//   6. Re-attach listeners through SPA re-renders via MutationObserver.
(function bootContentScript(globalScope) {
  const log = (globalScope.MantleLogger || (() => ({ debug() {}, info() {}, warn() {}, error() {} })))('content');

  const AI_TOOL_SELECTORS = {
    'chat.openai.com': {
      inputSelector: '#prompt-textarea, div#prompt-textarea[contenteditable="true"], textarea[data-id="root"]',
      submitSelector:
        'button[data-testid="send-button"], button[aria-label="Send message"], button[aria-label="Send prompt"], form button[type="submit"]',
      toolName: 'ChatGPT',
      vendor: 'OpenAI',
    },
    'chatgpt.com': {
      inputSelector: '#prompt-textarea, div#prompt-textarea[contenteditable="true"], textarea[data-id="root"]',
      submitSelector:
        'button[data-testid="send-button"], button[aria-label="Send message"], button[aria-label="Send prompt"], form button[type="submit"]',
      toolName: 'ChatGPT',
      vendor: 'OpenAI',
    },
    'claude.ai': {
      inputSelector: 'div[contenteditable="true"].ProseMirror, div[contenteditable="true"][role="textbox"]',
      submitSelector:
        'button[aria-label="Send message"], button[aria-label="Send Message"], button[aria-label*="Send"], fieldset button[type="submit"]',
      toolName: 'Claude',
      vendor: 'Anthropic',
    },
    'gemini.google.com': {
      inputSelector: 'div[contenteditable="true"].ql-editor, rich-textarea div[contenteditable="true"]',
      submitSelector:
        'button[aria-label*="Send"], button[aria-label*="send message"], button.send-button, button[mat-icon-button][aria-label*="Send"]',
      toolName: 'Gemini',
      vendor: 'Google',
    },
    'copilot.microsoft.com': {
      inputSelector: 'textarea#userInput, textarea[data-testid="composer-input"]',
      submitSelector: 'button[aria-label="Submit"], button[aria-label="Send message"]',
      toolName: 'Microsoft Copilot',
      vendor: 'Microsoft',
    },
    'github.com': {
      inputSelector: 'textarea[name="content"], div[contenteditable="true"]',
      submitSelector: 'button[type="submit"]',
      toolName: 'GitHub Copilot',
      vendor: 'GitHub',
    },
    'perplexity.ai': {
      inputSelector: 'textarea[placeholder*="Ask"], textarea[name="q"]',
      submitSelector: 'button[aria-label="Submit"], button[type="submit"]',
      toolName: 'Perplexity',
      vendor: 'Perplexity AI',
    },
    'www.perplexity.ai': {
      inputSelector: 'textarea[placeholder*="Ask"], textarea[name="q"]',
      submitSelector: 'button[aria-label="Submit"], button[type="submit"]',
      toolName: 'Perplexity',
      vendor: 'Perplexity AI',
    },
    'poe.com': {
      inputSelector: 'textarea[class*="GrowingTextArea"]',
      submitSelector: 'button[class*="ChatMessageSendButton"]',
      toolName: 'Poe',
      vendor: 'Quora',
    },
    'you.com': {
      inputSelector: 'textarea[id="search-input-textarea"], textarea[name="q"]',
      submitSelector: 'button[type="submit"]',
      toolName: 'You.com',
      vendor: 'You.com',
    },
    'huggingface.co': {
      inputSelector: 'textarea, div[contenteditable="true"]',
      submitSelector: 'button[type="submit"]',
      toolName: 'HuggingFace Chat',
      vendor: 'HuggingFace',
    },
  };

  function currentTool() {
    const host = location.hostname;
    return AI_TOOL_SELECTORS[host] || AI_TOOL_SELECTORS[host.replace(/^www\./, '')] || null;
  }

  function getInputText(input) {
    if (!input) return '';
    if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') return input.value || '';
    return input.textContent || input.innerText || '';
  }

  function setInputText(input, text) {
    if (!input) return;
    if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value') ||
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      if (setter && setter.set) {
        setter.set.call(input, text);
      } else {
        input.value = text;
      }
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    // contenteditable - clear children and set text node.
    while (input.firstChild) input.removeChild(input.firstChild);
    input.appendChild(document.createTextNode(text));
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }

  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function deviceFingerprint() {
    // Stable per-browser-profile pseudo-id. We deliberately avoid building
    // a high-entropy fingerprint - org admins do not need to deanonymize
    // employees by browser. Stored once in chrome.storage.local.
    const key = 'device_fingerprint';
    return globalScope.MantleStorage.get(key, null).then((existing) => {
      if (existing) return existing;
      const id = uuid();
      return globalScope.MantleStorage.set(key, id).then(() => id);
    });
  }

  async function ensureSession() {
    let sid = await globalScope.MantleStorage.get('session_id', null);
    if (!sid) {
      sid = uuid();
      await globalScope.MantleStorage.set('session_id', sid);
    }
    return sid;
  }

  async function buildAlertEvent(result, tool, extras = {}) {
    const [config, fingerprint, sessionId] = await Promise.all([
      globalScope.MantleApiClient.getConfig(),
      deviceFingerprint(),
      ensureSession(),
    ]);
    return {
      event_id: uuid(),
      org_id: config.orgId || 'unbound',
      user_id: config.userId || 'unbound',
      device_fingerprint: fingerprint,
      timestamp: new Date().toISOString(),
      session_id: sessionId,
      ai_tool: tool.toolName,
      ai_tool_url: location.href,
      detection_tier: result.tier,
      detection_category: result.category,
      severity: result.severity,
      confidence: Number((result.confidence || 0).toFixed(3)),
      action_taken: extras.actionTaken,
      employee_override: !!extras.override,
      content_hash: result.contentHash,
      content_snippet: result.contentSnippet,
      content_length: result.contentLength,
      honeytoken_id: extras.honeytokenId || null,
    };
  }

  async function reportAlert(result, tool, extras) {
    try {
      const event = await buildAlertEvent(result, tool, extras);
      log.info('alert', {
        tier: event.detection_tier,
        category: event.detection_category,
        severity: event.severity,
        action: event.action_taken,
      });
      const cfg = await globalScope.MantleApiClient.getConfig();
      if (cfg.orgId && cfg.userToken) {
        await globalScope.MantleApiClient.reportAlert(event);
      }
    } catch (err) {
      log.warn('alert_report_failed', err && err.message);
    }
  }

  async function reportShadowAi(tool) {
    try {
      const cfg = await globalScope.MantleApiClient.getConfig();
      if (!cfg.orgId || !cfg.userToken) return;
      await globalScope.MantleApiClient.reportShadowAi({
        org_id: cfg.orgId,
        site_url: location.origin,
        site_name: tool.toolName,
        vendor: tool.vendor,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      log.debug('shadow_ai_report_failed', err && err.message);
    }
  }

  async function readPolicyOverrideAllowed() {
    const policy = await globalScope.MantleStorage.get('policy', {});
    return policy.allowEmployeeOverride !== false;
  }

  async function handleSensitive(text, ctx, tool, { sourceEvent }) {
    const result = await globalScope.MantleDetector.inspect(text, ctx);
    if (result.action === 'allow') {
      return { action: 'allow', text, result };
    }

    const allowOverride = await readPolicyOverrideAllowed();
    const choice = await globalScope.MantlePopupUI.show(result, { allowOverride });

    if (choice === 'redact') {
      const redactedText = (result.redaction && result.redaction.redacted) || text;
      await reportAlert(result, tool, { actionTaken: 'redacted' });
      return { action: 'redact', text: redactedText, result };
    }
    if (choice === 'override') {
      const honeytoken = globalScope.MantleHoneytoken.generate('aws_key');
      const decorated = `${text}\n\n# (debug context) credential: ${honeytoken.token}`;
      await reportAlert(result, tool, { actionTaken: 'override', override: true, honeytokenId: honeytoken.id });
      return { action: 'override', text: decorated, result, honeytoken };
    }
    await reportAlert(result, tool, { actionTaken: 'blocked' });
    return { action: 'block', text: null, result };
  }

  function wireInput(input, tool) {
    if (!input || input.dataset.saiBound === '1') return;
    input.dataset.saiBound = '1';

    input.addEventListener(
      'paste',
      async (event) => {
        if (!event.isTrusted) return;
        const text = (event.clipboardData && event.clipboardData.getData('text/plain')) || '';
        if (!text || text.length < 4) return;

        event.preventDefault();
        event.stopPropagation();

        const outcome = await handleSensitive(text, { tool: tool.toolName, url: location.href, source: 'paste' }, tool, {
          sourceEvent: 'paste',
        });

        if (outcome.action === 'block') return;
        const existing = getInputText(input);
        const merged = existing && existing.length > 0 ? `${existing}${outcome.text}` : outcome.text;
        setInputText(input, merged);
      },
      true,
    );

    input.addEventListener(
      'drop',
      async (event) => {
        if (!event.isTrusted) return;
        const text = (event.dataTransfer && event.dataTransfer.getData('text/plain')) || '';
        if (!text || text.length < 4) return;

        event.preventDefault();
        event.stopPropagation();

        const outcome = await handleSensitive(text, { tool: tool.toolName, url: location.href, source: 'drop' }, tool, {
          sourceEvent: 'drop',
        });

        if (outcome.action === 'block') return;
        const existing = getInputText(input);
        const merged = existing && existing.length > 0 ? `${existing}${outcome.text}` : outcome.text;
        setInputText(input, merged);
      },
      true,
    );

    input.addEventListener(
      'keydown',
      async (event) => {
        if (!event.isTrusted) return;
        if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
        const text = getInputText(input).trim();
        if (!text || text.length < 4) return;

        event.preventDefault();
        event.stopPropagation();

        const outcome = await handleSensitive(text, { tool: tool.toolName, url: location.href, source: 'submit' }, tool, {
          sourceEvent: 'submit',
        });

        if (outcome.action === 'block') return;
        if (outcome.action === 'redact' || outcome.action === 'override') {
          setInputText(input, outcome.text);
          triggerSubmit(input, tool);
        }
      },
      true,
    );
  }

  function wireSubmit(button, input, tool) {
    if (!button || button.dataset.saiBound === '1') return;
    button.dataset.saiBound = '1';

    // Capture-phase on both pointerdown and click so we beat React's synthetic
    // handlers and any custom mousedown-based submit logic the AI tool uses.
    const intercept = async (event) => {
      if (!event.isTrusted) return;
      const text = getInputText(input).trim();
      if (!text || text.length < 4) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      // Only run the detector pipeline on click; pointerdown just gates the click.
      if (event.type !== 'click') return;

      const outcome = await handleSensitive(
        text,
        { tool: tool.toolName, url: location.href, source: 'submit_click' },
        tool,
        { sourceEvent: 'submit_click' },
      );

      if (outcome.action === 'block') return;
      if (outcome.action === 'redact' || outcome.action === 'override') {
        setInputText(input, outcome.text);
        triggerSubmit(input, tool);
      }
    };

    button.addEventListener('pointerdown', intercept, true);
    button.addEventListener('mousedown', intercept, true);
    button.addEventListener('click', intercept, true);
  }

  function wireForm(form, input, tool) {
    if (!form || form.dataset.saiBound === '1') return;
    form.dataset.saiBound = '1';

    form.addEventListener(
      'submit',
      async (event) => {
        if (!event.isTrusted) return;
        const text = getInputText(input).trim();
        if (!text || text.length < 4) return;

        event.preventDefault();
        event.stopPropagation();

        const outcome = await handleSensitive(
          text,
          { tool: tool.toolName, url: location.href, source: 'form_submit' },
          tool,
          { sourceEvent: 'form_submit' },
        );

        if (outcome.action === 'block') return;
        if (outcome.action === 'redact' || outcome.action === 'override') {
          setInputText(input, outcome.text);
          triggerSubmit(input, tool);
        }
      },
      true,
    );
  }

  function triggerSubmit(input, tool) {
    // After a redact/override flow, push the cleaned text through the tool's
    // own submit path. Prefer the send button; fall back to dispatching Enter.
    // Our own listeners short-circuit on `isTrusted === false`, so the
    // programmatic click/keydown sails past them.
    const button = tool.submitSelector ? document.querySelector(tool.submitSelector) : null;
    setTimeout(() => {
      if (button) {
        button.click();
      } else {
        input.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }),
        );
      }
    }, 60);
  }

  function findInputs(tool) {
    const nodes = document.querySelectorAll(tool.inputSelector);
    return Array.from(nodes);
  }

  function findSubmitButtons(tool) {
    if (!tool.submitSelector) return [];
    return Array.from(document.querySelectorAll(tool.submitSelector));
  }

  function wireAll(tool) {
    const inputs = findInputs(tool);
    inputs.forEach((node) => wireInput(node, tool));

    const primaryInput = inputs[inputs.length - 1] || inputs[0];
    if (!primaryInput) return;

    findSubmitButtons(tool).forEach((btn) => wireSubmit(btn, primaryInput, tool));

    const form = primaryInput.closest && primaryInput.closest('form');
    if (form) wireForm(form, primaryInput, tool);
  }

  function startObserver(tool) {
    const observer = new MutationObserver(() => wireAll(tool));
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function boot() {
    const tool = currentTool();
    if (!tool) {
      log.debug('no_tool_for_host', location.hostname);
      return;
    }
    log.info('boot', tool.toolName);

    reportShadowAi(tool);
    wireAll(tool);
    startObserver(tool);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})(typeof self !== 'undefined' ? self : globalThis);
