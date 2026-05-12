// Mantle background service worker (MV3 module).
//
// Purpose:
//   - Maintain session-level state (token, org id, fingerprint).
//   - Schedule periodic heartbeat checks so the dashboard knows agents
//     are alive even on quiet days.
//   - Forward shadow-ai visits when content scripts opened pages but
//     the tab closed before the request flushed.
//
// MV3 service workers are stateless - we treat them as event handlers
// only and persist everything to chrome.storage.local.

const HEARTBEAT_ALARM = 'mantle-heartbeat';
const SHADOW_AI_KEY = 'mantle:shadow_ai_queue';

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    await chrome.storage.local.set({
      'mantle:config': {
        apiBaseUrl: 'https://api.mantle.dev',
        orgId: '',
        userToken: '',
        userId: '',
        timeoutMs: 5000,
      },
      'mantle:policy': {
        tier1Enabled: true,
        tier2Enabled: true,
        tier3Enabled: true,
        allowEmployeeOverride: false,
      },
      logLevel: 'warn',
    });
  }
  await chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 30 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== HEARTBEAT_ALARM) return;
  try {
    const { 'mantle:config': config } = await chrome.storage.local.get(['mantle:config']);
    if (!config || !config.orgId || !config.userToken) return;
    await fetch(`${config.apiBaseUrl}/api/v1/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.userToken}`,
        'X-Org-Id': config.orgId,
      },
      body: JSON.stringify({ source: 'extension', timestamp: new Date().toISOString() }),
    }).catch(() => {});
  } catch {
    // Silent - heartbeat failures are not actionable from the worker.
  }
});

// Content scripts may send messages here when they cannot reach the API
// directly (rare, but possible in cross-origin iframes etc.). We enqueue
// and flush on the next heartbeat.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;
  if (message.type === 'ping') {
    sendResponse({ ok: true });
    return false;
  }
  if (message.type === 'shadow_ai_visit') {
    enqueueShadowAi(message.payload).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

async function enqueueShadowAi(payload) {
  const { [SHADOW_AI_KEY]: existing } = await chrome.storage.local.get([SHADOW_AI_KEY]);
  const queue = Array.isArray(existing) ? existing : [];
  queue.push({ ...payload, queuedAt: new Date().toISOString() });
  await chrome.storage.local.set({ [SHADOW_AI_KEY]: queue.slice(-200) });
}
