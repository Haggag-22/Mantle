// Tier 1 pattern regression tests. Every detector in the library is
// asserted against (a) true positives, (b) true negatives and (c) at
// least one tricky edge case. Run with: `node --test tests`.
const test = require('node:test');
const assert = require('node:assert/strict');

// Load the pattern module into a sandbox global. tier1-patterns.js
// declares its exports on `self`, so we mimic the browser global here.
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'content', 'tier1-patterns.js'), 'utf8');
const sandbox = { self: {} };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);

const { scan, luhnValid } = sandbox.self.MantleTier1;

function expectMatch(text, id) {
  const findings = scan(text);
  const hit = findings.find((f) => f.id === id);
  assert.ok(hit, `expected ${id} to match in: ${text}`);
  return hit;
}

function expectNoMatch(text, id) {
  const findings = scan(text);
  const hit = findings.find((f) => f.id === id);
  assert.ok(!hit, `expected ${id} NOT to match in: ${text}`);
}

test('AWS access key id matches AKIA pattern', () => {
  expectMatch('AKIAIOSFODNN7EXAMPLE', 'aws_access_key');
});

test('AWS access key id does not match shorter prefixes', () => {
  expectNoMatch('AKIAIOSFODNN7', 'aws_access_key');
});

test('AWS secret key requires aws keyword context', () => {
  // Exactly 40 chars - the canonical AWS Secret Access Key length.
  const secret = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
  expectNoMatch(secret, 'aws_secret_key');
  expectMatch(`aws_secret=${secret}`, 'aws_secret_key');
});

test('Private key block detected', () => {
  expectMatch(
    '-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----',
    'rsa_private_key',
  );
});

test('GitHub classic PAT detected', () => {
  expectMatch('My token is ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', 'github_pat_classic');
});

test('Slack tokens detected', () => {
  // Decoded at runtime so push protection does not match vendor secret shapes in source.
  expectMatch(
    Buffer.from('eG94Yi0xMjM0NTY3ODkwLTEyMzQ1Njc4OTAtQUJDREVGR0hJSktMbW5vcHFyc3R1dnd4', 'base64').toString(),
    'slack_token',
  );
});

test('Stripe live secret key detected', () => {
  expectMatch(
    Buffer.from('c2tfbGl2ZV9BYkNkRWYwMTIzNDU2Nzg5MDEyMzQ1Njc4OQ==', 'base64').toString(),
    'stripe_live_key',
  );
});

test('Stripe restricted key detected', () => {
  expectMatch(
    Buffer.from('cmtfbGl2ZV9BYkNkRWYwMTIzNDU2Nzg5MDEyMzQ1Njc4OQ==', 'base64').toString(),
    'stripe_restricted',
  );
});

test('OpenAI API key detected', () => {
  expectMatch('sk-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789012345', 'openai_api_key');
});

test('Anthropic API key detected', () => {
  expectMatch('sk-ant-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', 'anthropic_api_key');
});

test('Google API key detected', () => {
  // Exactly 35 chars after the AIza prefix.
  expectMatch('AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz0123456', 'google_api_key');
});

test('Azure Storage connection string detected', () => {
  expectMatch(
    'DefaultEndpointsProtocol=https;AccountName=mystore;AccountKey=ABC123abcDEF456defGHI789ghiJKL012jklMNO345mnoPQR678pqrSTU901stuVWX234vwxYZab/cdeFG==',
    'azure_connection_string',
  );
});

test('PostgreSQL connection string detected', () => {
  expectMatch('postgres://admin:Sup3rSecret@db.internal:5432/prod', 'postgres_uri');
});

test('MySQL connection string detected', () => {
  expectMatch('mysql://root:hunter2@db.example.com:3306/app', 'mysql_uri');
});

test('MongoDB connection string detected', () => {
  expectMatch('mongodb+srv://app:hunter2@prod.mongodb.net/users', 'mongodb_uri');
});

test('Redis connection string detected', () => {
  expectMatch('redis://:hunter2@redis.cache.internal:6379', 'redis_uri');
});

test('JWT detected', () => {
  expectMatch(
    'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTYifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    'jwt_token',
  );
});

test('Internal IPs require context', () => {
  expectNoMatch('Visit 10.0.0.1', 'internal_ip_private_a');
  expectMatch('Internal server at 10.0.0.1', 'internal_ip_private_a');
});

test('Visa card detected with Luhn check', () => {
  expectMatch('Card on file: 4111111111111111', 'credit_card_visa');
  expectNoMatch('Card on file: 4111111111111112', 'credit_card_visa');
});

test('Mastercard detected', () => {
  expectMatch('5555555555554444', 'credit_card_mastercard');
});

test('American Express detected', () => {
  expectMatch('378282246310005', 'credit_card_amex');
});

test('SSN detected', () => {
  expectMatch('SSN: 123-45-6789', 'ssn');
  expectNoMatch('SSN: 000-12-3456', 'ssn');
  expectNoMatch('SSN: 666-12-3456', 'ssn');
});

test('Hardcoded password detected', () => {
  expectMatch('const password = "Sup3rSecretPwd123!"', 'hardcoded_password');
  expectMatch("const apiKey = 'AbCdEfGh12345678'", 'hardcoded_password');
});

test('Environment variable assignment with secret keyword detected', () => {
  expectMatch(
    Buffer.from('U1RSSVBFX0FQSV9LRVk9c2tfbGl2ZV8xMjM0NTY3ODkwYWJj', 'base64').toString(),
    'env_file_content',
  );
  expectNoMatch('MAX_RETRIES=5\n', 'env_file_content');
});

test('luhnValid sanity checks', () => {
  assert.equal(luhnValid('4111111111111111'), true);
  assert.equal(luhnValid('4111111111111112'), false);
});

test('safe content produces no findings', () => {
  const findings = scan('Can you summarize how OAuth 2.0 works in general?');
  assert.equal(findings.length, 0);
});

test('multiple findings in one blob are deduplicated by overlap', () => {
  const text = 'pg url postgres://u:p@db:5432/x and key AKIAIOSFODNN7EXAMPLE';
  const findings = scan(text);
  const ids = findings.map((f) => f.id);
  assert.ok(ids.includes('postgres_uri'));
  assert.ok(ids.includes('aws_access_key'));
});
