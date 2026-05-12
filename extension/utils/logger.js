// Mantle logger - lightweight namespaced logger.
// Avoids raw console.log scattered through production code. Log level is
// controlled per environment via chrome.storage.local.
(function attachLogger(globalScope) {
  const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

  function makeLogger(namespace) {
    let currentLevel = LEVELS.warn;

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['logLevel'], (result) => {
        if (result && result.logLevel && LEVELS[result.logLevel] != null) {
          currentLevel = LEVELS[result.logLevel];
        }
      });
    }

    function emit(level, args) {
      if (LEVELS[level] < currentLevel) return;
      const prefix = `[Mantle:${namespace}]`;
      // eslint-disable-next-line no-console
      const fn = console[level === 'debug' ? 'log' : level] || console.log;
      fn(prefix, ...args);
    }

    return {
      debug: (...a) => emit('debug', a),
      info: (...a) => emit('info', a),
      warn: (...a) => emit('warn', a),
      error: (...a) => emit('error', a),
      setLevel: (lvl) => {
        if (LEVELS[lvl] != null) currentLevel = LEVELS[lvl];
      },
    };
  }

  globalScope.MantleLogger = makeLogger;
})(typeof self !== 'undefined' ? self : globalThis);
