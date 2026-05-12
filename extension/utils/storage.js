// Thin promise wrapper around chrome.storage.local with namespacing.
// Used for org config, user JWT, telemetry toggles, and Shadow AI cache.
(function attachStorage(globalScope) {
  const NS = 'mantle';

  function nsKey(key) {
    return `${NS}:${key}`;
  }

  async function get(key, fallback = null) {
    return new Promise((resolve) => {
      chrome.storage.local.get([nsKey(key)], (result) => {
        const value = result[nsKey(key)];
        resolve(value === undefined ? fallback : value);
      });
    });
  }

  async function set(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [nsKey(key)]: value }, () => resolve());
    });
  }

  async function remove(key) {
    return new Promise((resolve) => {
      chrome.storage.local.remove([nsKey(key)], () => resolve());
    });
  }

  async function getAll() {
    return new Promise((resolve) => {
      chrome.storage.local.get(null, (all) => {
        const out = {};
        for (const k of Object.keys(all)) {
          if (k.startsWith(`${NS}:`)) {
            out[k.slice(NS.length + 1)] = all[k];
          }
        }
        resolve(out);
      });
    });
  }

  globalScope.MantleStorage = { get, set, remove, getAll };
})(typeof self !== 'undefined' ? self : globalThis);
