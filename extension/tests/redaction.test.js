// Semantic redaction tests. Verifies that the redactor preserves the
// surrounding context while replacing only the sensitive substrings.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

function load(file, ctx) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'content', file), 'utf8');
  vm.runInContext(src, ctx);
}

const sandbox = { self: {} };
vm.createContext(sandbox);
load('tier1-patterns.js', sandbox);
load('redaction.js', sandbox);

const { scan } = sandbox.self.MantleTier1;
const { redactFindings, safeSnippet, applyLlmRedaction } = sandbox.self.MantleRedaction;

test('redacts postgres connection string but keeps surrounding text', () => {
  const text = 'Can you help me connect to postgres://admin:Sup3rSecret@db.internal.company.com:5432/prod?';
  const findings = scan(text);
  const { redacted } = redactFindings(text, findings);
  assert.match(redacted, /\[REDACTED: POSTGRESQL_CONNECTION_STRING\]/);
  assert.ok(redacted.startsWith('Can you help me connect to'));
  assert.ok(redacted.endsWith('?'));
});

test('redacts anthropic api key inside code', () => {
  const text = "Debug this: const apiKey = 'sk-ant-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';";
  const findings = scan(text);
  const { redacted } = redactFindings(text, findings);
  assert.match(redacted, /\[REDACTED: ANTHROPIC_API_KEY\]/);
});

test('safeSnippet truncates long strings', () => {
  const long = 'a'.repeat(500);
  const snip = safeSnippet(long, 100);
  assert.equal(snip.length, 100);
});

test('llm redaction is preferred when present', () => {
  const result = applyLlmRedaction('original', '[REDACTED: PII] details');
  assert.equal(result.redacted, '[REDACTED: PII] details');
});
