// Mantle browser-action popup. Surfaces today's stats, org status,
// and toggles. Stats are computed locally from the per-event mirror that
// the content script writes to chrome.storage.local on each detection.
(function popupBoot() {
  const els = {
    events: document.getElementById('stat-events'),
    blocked: document.getElementById('stat-blocked'),
    redacted: document.getElementById('stat-redacted'),
    orgName: document.getElementById('org-name'),
    status: document.getElementById('status'),
    detection: document.getElementById('toggle-detection'),
    override: document.getElementById('toggle-override'),
    openDashboard: document.getElementById('open-dashboard'),
    openOptions: document.getElementById('open-options'),
  };

  function get(key) {
    return new Promise((resolve) => chrome.storage.local.get([key], (r) => resolve(r[key])));
  }

  function set(key, value) {
    return new Promise((resolve) => chrome.storage.local.set({ [key]: value }, () => resolve()));
  }

  async function refresh() {
    const config = (await get('mantle:config')) || {};
    const policy = (await get('mantle:policy')) || {};
    const todayKey = `mantle:stats:${new Date().toISOString().slice(0, 10)}`;
    const stats = (await get(todayKey)) || { events: 0, blocked: 0, redacted: 0 };

    els.events.textContent = stats.events || 0;
    els.blocked.textContent = stats.blocked || 0;
    els.redacted.textContent = stats.redacted || 0;
    els.orgName.textContent = config.orgName || (config.orgId ? config.orgId : 'Not configured');
    els.detection.checked = policy.tier1Enabled !== false;
    els.override.checked = !!policy.allowEmployeeOverride;

    if (policy.tier1Enabled === false) {
      els.status.textContent = 'Paused';
      els.status.className = 'status status-off';
    } else {
      els.status.textContent = 'Active';
      els.status.className = 'status status-on';
    }
  }

  els.detection.addEventListener('change', async (e) => {
    const policy = (await get('mantle:policy')) || {};
    policy.tier1Enabled = e.target.checked;
    policy.tier2Enabled = e.target.checked;
    policy.tier3Enabled = e.target.checked;
    await set('mantle:policy', policy);
    refresh();
  });

  els.override.addEventListener('change', async (e) => {
    const policy = (await get('mantle:policy')) || {};
    policy.allowEmployeeOverride = e.target.checked;
    await set('mantle:policy', policy);
  });

  els.openOptions.addEventListener('click', () => chrome.runtime.openOptionsPage());
  els.openDashboard.addEventListener('click', async () => {
    const config = (await get('mantle:config')) || {};
    const url = config.dashboardUrl || 'https://dashboard.mantle.dev';
    chrome.tabs.create({ url });
  });

  refresh();
})();
