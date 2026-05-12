// Mantle options page. Persists org binding, endpoint overrides,
// per-tier toggles, privacy toggles and log level. Refuses to save an
// insecure (HTTP) API URL unless the user is explicitly targeting
// localhost for development.
(function optionsBoot() {
  const fields = {
    orgId: document.getElementById('org-id'),
    orgName: document.getElementById('org-name'),
    userToken: document.getElementById('user-token'),
    apiBaseUrl: document.getElementById('api-base-url'),
    dashboardUrl: document.getElementById('dashboard-url'),
    tier1: document.getElementById('tier1'),
    tier2: document.getElementById('tier2'),
    tier3: document.getElementById('tier3'),
    allowOverride: document.getElementById('allow-override'),
    anonymize: document.getElementById('anonymize'),
    logLevel: document.getElementById('log-level'),
  };

  function get(key) {
    return new Promise((resolve) => chrome.storage.local.get([key], (r) => resolve(r[key])));
  }
  function set(obj) {
    return new Promise((resolve) => chrome.storage.local.set(obj, () => resolve()));
  }

  async function load() {
    const config = (await get('mantle:config')) || {};
    const policy = (await get('mantle:policy')) || {};
    const privacy = (await get('mantle:privacy')) || {};
    const logLevel = (await get('logLevel')) || 'warn';

    fields.orgId.value = config.orgId || '';
    fields.orgName.value = config.orgName || '';
    fields.userToken.value = config.userToken || '';
    fields.apiBaseUrl.value = config.apiBaseUrl || 'https://api.mantle.dev';
    fields.dashboardUrl.value = config.dashboardUrl || 'https://dashboard.mantle.dev';
    fields.tier1.checked = policy.tier1Enabled !== false;
    fields.tier2.checked = policy.tier2Enabled !== false;
    fields.tier3.checked = policy.tier3Enabled !== false;
    fields.allowOverride.checked = !!policy.allowEmployeeOverride;
    fields.anonymize.checked = !!privacy.anonymize;
    fields.logLevel.value = logLevel;
  }

  function validUrl(url) {
    if (!url) return false;
    if (url.startsWith('https://')) return true;
    if (url.startsWith('http://localhost')) return true;
    if (url.startsWith('http://127.0.0.1')) return true;
    return false;
  }

  async function save() {
    const statusEl = document.getElementById('save-status');
    statusEl.style.color = '#16a34a';
    statusEl.textContent = '';

    if (!validUrl(fields.apiBaseUrl.value) || !validUrl(fields.dashboardUrl.value)) {
      statusEl.style.color = '#b91c1c';
      statusEl.textContent = 'Endpoints must use HTTPS (or localhost for development).';
      return;
    }

    await set({
      'mantle:config': {
        orgId: fields.orgId.value.trim(),
        orgName: fields.orgName.value.trim(),
        userToken: fields.userToken.value.trim(),
        apiBaseUrl: fields.apiBaseUrl.value.trim(),
        dashboardUrl: fields.dashboardUrl.value.trim(),
        timeoutMs: 5000,
      },
      'mantle:policy': {
        tier1Enabled: fields.tier1.checked,
        tier2Enabled: fields.tier2.checked,
        tier3Enabled: fields.tier3.checked,
        allowEmployeeOverride: fields.allowOverride.checked,
      },
      'mantle:privacy': { anonymize: fields.anonymize.checked },
      logLevel: fields.logLevel.value,
    });

    statusEl.textContent = 'Saved.';
    setTimeout(() => (statusEl.textContent = ''), 2500);
  }

  document.getElementById('save').addEventListener('click', save);
  load();
})();
