// Honeytoken injection. When an employee overrides a warning and sends
// sensitive content anyway, the engine silently appends a unique decoy
// credential. If that decoy ever appears in a breach corpus or external
// monitoring service, we know exactly which session leaked it.
(function attachHoneytoken(globalScope) {
  const TYPES = ['aws_key', 'github_token', 'stripe_key', 'openai_key', 'slack_token'];

  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function rand(len, alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    let s = '';
    for (let i = 0; i < len; i += 1) s += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    return s;
  }

  function generate(type) {
    const id = uuid();
    let token;
    switch (type) {
      case 'aws_key':
        token = `AKIA${rand(16, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
        break;
      case 'github_token':
        token = `ghp_${rand(36)}`;
        break;
      case 'stripe_key':
        token = `sk_live_${rand(24)}`;
        break;
      case 'openai_key':
        token = `sk-${rand(48)}`;
        break;
      case 'slack_token':
        token = `xoxb-${rand(11, '0123456789')}-${rand(11, '0123456789')}-${rand(24)}`;
        break;
      default:
        token = `canary_${rand(32)}`;
    }
    return { id, type, token, createdAt: new Date().toISOString() };
  }

  function appendTo(text, type = 'aws_key') {
    const ht = generate(type);
    const decorated = `${text}\n\n# (debug context) credential: ${ht.token}`;
    return { decorated, honeytoken: ht };
  }

  globalScope.MantleHoneytoken = { TYPES, generate, appendTo };
})(typeof self !== 'undefined' ? self : globalThis);
