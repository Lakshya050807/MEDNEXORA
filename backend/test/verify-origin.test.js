import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const backendRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const verifyOriginUrl = pathToFileURL(resolve(backendRoot, 'src/middleware/verifyOrigin.js')).href;
const stagingOrigin = 'https://mednexora-shk6-git-launch-production-merge-ab5f0e-lakshya-a424.vercel.app';
const probeScript = `
  const { verifyOrigin } = await import(${JSON.stringify(verifyOriginUrl)});
  const headers = JSON.parse(${JSON.stringify('__ORIGIN_GUARD_HEADERS__')});
  const logLines = [];
  console.info = (...values) => logLines.push(values.map(String).join(' '));
  let nextCalled = false;
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  verifyOrigin({
    method: 'POST',
    baseUrl: '/api/admin',
    path: '/login',
    get(name) { return headers[name.toLowerCase()]; },
  }, response, () => { nextCalled = true; });
  process.stdout.write(JSON.stringify({ statusCode: response.statusCode, body: response.body, nextCalled, logLines }));
`;

function runProbe({ appEnv = 'staging', diagnosticsFlag, headers = {} } = {}) {
  const script = probeScript.replace(JSON.stringify('__ORIGIN_GUARD_HEADERS__'), JSON.stringify(JSON.stringify(headers)));
  const environment = {
    PATH: process.env.PATH ?? '',
    SystemRoot: process.env.SystemRoot ?? '',
    WINDIR: process.env.WINDIR ?? '',
    TEMP: process.env.TEMP ?? '',
    TMP: process.env.TMP ?? '',
    NODE_ENV: appEnv === 'staging' ? 'production' : 'test',
    APP_ENV: appEnv,
    APP_ORIGIN: stagingOrigin,
    SESSION_SECRET: 'origin-guard-test-session-secret-at-least-32-bytes',
    RAZORPAY_MODE: 'test',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/origin_guard_test',
    PRIVATE_STORAGE_DIR: resolve(backendRoot, 'test', 'private-origin-storage'),
    DOTENV_CONFIG_PATH: resolve(backendRoot, '.env.origin-guard-test-does-not-exist'),
  };
  if (diagnosticsFlag !== undefined) environment.STAGING_ORIGIN_GUARD_DIAGNOSTICS_ENABLED = diagnosticsFlag;

  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: backendRoot,
    env: environment,
    encoding: 'utf8',
    timeout: 10_000,
  });
}

function parseProbe(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function parseDiagnostic(logLine) {
  const prefix = '[staging-origin-guard] ';
  assert.ok(logLine.startsWith(prefix));
  return JSON.parse(logLine.slice(prefix.length));
}

test('exact Staging same-origin admin login headers pass the origin middleware', () => {
  const result = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: { origin: stagingOrigin, 'sec-fetch-site': 'same-origin' },
  }));

  assert.equal(result.nextCalled, true);
  assert.equal(result.statusCode, null);
  assert.equal(result.body, null);
  assert.deepEqual(parseDiagnostic(result.logLines[0]), {
    event: 'admin_login_origin_guard',
    originMatch: 'match',
    fetchSiteCategory: 'same-origin',
    decision: 'allowed',
    reason: 'ALLOWED',
  });
});

test('an unapproved Origin remains rejected with the existing safe 403 response', () => {
  const result = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: { origin: 'https://unapproved.example', 'sec-fetch-site': 'same-origin' },
  }));

  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 403);
  assert.deepEqual(result.body, { message: 'This request origin is not allowed.' });
  assert.equal(parseDiagnostic(result.logLines[0]).reason, 'ORIGIN_MISMATCH');
});

test('immutable deployment URLs are not backend trust origins; Preview code canonicalizes before API use', () => {
  const result = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: {
      origin: 'https://mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app',
      'sec-fetch-site': 'same-origin',
    },
  }));

  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 403);
  assert.equal(parseDiagnostic(result.logLines[0]).reason, 'ORIGIN_MISMATCH');
});

test('Origin null and spoofed forwarded headers cannot bypass the exact Staging origin check', () => {
  const nullOrigin = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: { origin: 'null', 'sec-fetch-site': 'same-origin' },
  }));
  assert.equal(nullOrigin.nextCalled, false);
  assert.equal(nullOrigin.statusCode, 403);

  const forwardedOnly = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: {
      'x-forwarded-host': 'mednexora-shk6-git-launch-production-merge-ab5f0e-lakshya-a424.vercel.app',
      'x-forwarded-origin': stagingOrigin,
      'sec-fetch-site': 'same-origin',
    },
  }));
  assert.equal(forwardedOnly.nextCalled, false);
  assert.equal(forwardedOnly.statusCode, 403);
  assert.equal(parseDiagnostic(forwardedOnly.logLines[0]).reason, 'ORIGIN_MISSING');

  const originSpoofedByForwardedHeader = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: {
      origin: 'https://attacker.example',
      'x-forwarded-host': 'mednexora-shk6-git-launch-production-merge-ab5f0e-lakshya-a424.vercel.app',
      'x-forwarded-origin': stagingOrigin,
      'sec-fetch-site': 'same-origin',
    },
  }));
  assert.equal(originSpoofedByForwardedHeader.nextCalled, false);
  assert.equal(originSpoofedByForwardedHeader.statusCode, 403);
  assert.equal(parseDiagnostic(originSpoofedByForwardedHeader.logLines[0]).reason, 'ORIGIN_MISMATCH');
});
test('cross-site fetch metadata is rejected even when Origin matches Staging', () => {
  const result = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: { origin: stagingOrigin, 'sec-fetch-site': 'cross-site' },
  }));

  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 403);
  assert.equal(parseDiagnostic(result.logLines[0]).reason, 'CROSS_SITE_FETCH');
});

test('diagnostic log allowlists fields and never emits raw or unexpected header values', () => {
  const sensitiveMarker = 'should-never-appear-in-logs';
  const result = parseProbe(runProbe({
    diagnosticsFlag: 'true',
    headers: {
      origin: `https://unapproved.example/${sensitiveMarker}?credential=${sensitiveMarker}`,
      'sec-fetch-site': `unexpected-${sensitiveMarker}`,
    },
  }));
  const output = JSON.stringify(result.logLines);

  assert.equal(output.includes(sensitiveMarker), false);
  assert.deepEqual(parseDiagnostic(result.logLines[0]), {
    event: 'admin_login_origin_guard',
    originMatch: 'mismatch',
    fetchSiteCategory: 'other',
    decision: 'rejected',
    reason: 'ORIGIN_MISMATCH',
  });
});

test('origin diagnostics are disabled when the Staging flag is omitted', () => {
  const result = parseProbe(runProbe({
    headers: { origin: stagingOrigin, 'sec-fetch-site': 'same-origin' },
  }));

  assert.equal(result.nextCalled, true);
  assert.deepEqual(result.logLines, []);
});

test('the Staging origin diagnostic flag cannot be enabled outside APP_ENV=staging', () => {
  const result = runProbe({ appEnv: 'test', diagnosticsFlag: 'true' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /STAGING_ORIGIN_GUARD_DIAGNOSTICS_ENABLED may only be enabled when APP_ENV=staging/u);
});
