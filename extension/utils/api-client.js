// Mantle backend API client. Used by the content script and service
// worker to ship alert events and request server-side Tier 3 classification.
// Never transmits raw sensitive content - only hashes and redacted snippets.
(function attachApiClient(globalScope) {
  const DEFAULTS = {
    apiBaseUrl: 'https://api.mantle.dev',
    timeoutMs: 5000,
  };

  const log = (globalScope.MantleLogger || (() => ({ warn() {}, error() {}, debug() {} })))('api');

  async function getConfig() {
    if (!globalScope.MantleStorage) return DEFAULTS;
    const stored = await globalScope.MantleStorage.get('config', {});
    return {
      apiBaseUrl: stored.apiBaseUrl || DEFAULTS.apiBaseUrl,
      orgId: stored.orgId || null,
      userToken: stored.userToken || null,
      timeoutMs: stored.timeoutMs || DEFAULTS.timeoutMs,
    };
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('request_timeout')), ms)),
    ]);
  }

  async function request(path, { method = 'GET', body = null, signal = null } = {}) {
    const cfg = await getConfig();
    if (!cfg.apiBaseUrl.startsWith('https://') && !cfg.apiBaseUrl.startsWith('http://localhost')) {
      throw new Error('insecure_api_url');
    }

    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (cfg.userToken) headers.Authorization = `Bearer ${cfg.userToken}`;
    if (cfg.orgId) headers['X-Org-Id'] = cfg.orgId;

    try {
      const res = await withTimeout(
        fetch(`${cfg.apiBaseUrl}${path}`, {
          method,
          headers,
          body: body ? JSON.stringify(body) : null,
          signal,
        }),
        cfg.timeoutMs,
      );
      if (!res.ok) {
        log.warn('non-2xx', res.status, path);
        return { ok: false, status: res.status, data: null };
      }
      const data = await res.json().catch(() => null);
      return { ok: true, status: res.status, data };
    } catch (err) {
      log.warn('request_failed', path, err && err.message);
      return { ok: false, status: 0, data: null, error: err && err.message };
    }
  }

  async function reportAlert(alertEvent) {
    return request('/api/v1/alerts', { method: 'POST', body: alertEvent });
  }

  async function classify(content, context) {
    return request('/api/v1/classify', {
      method: 'POST',
      body: { content, context, org_id: (await getConfig()).orgId },
    });
  }

  async function reportShadowAi(visit) {
    return request('/api/v1/shadow-ai', { method: 'POST', body: visit });
  }

  globalScope.MantleApiClient = { request, reportAlert, classify, reportShadowAi, getConfig };
})(typeof self !== 'undefined' ? self : globalThis);
