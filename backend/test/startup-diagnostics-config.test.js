import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const configProbe = "const { env } = await import('./src/config/env.js'); process.stdout.write(JSON.stringify({ enabled: env.mongoStartupRejectionDiagnosticsEnabled }));";
const baseEnvironment = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  WINDIR: process.env.WINDIR,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
  NODE_ENV: 'production',
  APP_ENV: 'staging',
  RAZORPAY_MODE: 'test',
  SESSION_SECRET: 'startup-diagnostics-config-test-session-secret-32-bytes',
  APP_ORIGIN: 'https://mednexora.example.test',
  PRIVATE_STORAGE_DIR: resolve(process.cwd(), 'private-files'),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/diagnostics_config_test',
  DOTENV_CONFIG_PATH: resolve(process.cwd(), '.env.startup-diagnostics-test-does-not-exist'),
};

function runConfig(overrides = {}) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', configProbe], {
    cwd: process.cwd(),
    env: { ...baseEnvironment, ...overrides },
    encoding: 'utf8',
  });
}

test('MongoDB startup rejection diagnostics default to disabled in Staging', () => {
  const result = runConfig();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { enabled: false });
});

test('the explicit diagnostics opt-in is accepted in Staging only', () => {
  const result = runConfig({ MONGODB_STARTUP_REJECTION_DIAGNOSTICS_ENABLED: 'true' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { enabled: true });
});

test('the diagnostics opt-in remains ineffective in Production and development', () => {
  const production = runConfig({
    APP_ENV: 'production',
    RAZORPAY_MODE: 'live',
    RAZORPAY_KEY_ID: 'rzp_live_startup-diagnostics-config-test',
    RAZORPAY_KEY_SECRET: 'startup-diagnostics-production-test-secret',
    RAZORPAY_WEBHOOK_SECRET: 'startup-diagnostics-production-webhook-test-secret',
    MONGODB_STARTUP_REJECTION_DIAGNOSTICS_ENABLED: 'true',
  });
  assert.equal(production.status, 0, production.stderr);
  assert.deepEqual(JSON.parse(production.stdout), { enabled: false });

  const development = runConfig({
    NODE_ENV: 'development',
    APP_ENV: 'development',
    RAZORPAY_MODE: 'test',
    MONGODB_STARTUP_REJECTION_DIAGNOSTICS_ENABLED: 'true',
  });
  assert.equal(development.status, 0, development.stderr);
  assert.deepEqual(JSON.parse(development.stdout), { enabled: false });
});

test('Staging rejects an invalid diagnostics flag without echoing its value', () => {
  const invalidValue = 'true;private-startup-detail';
  const result = runConfig({ MONGODB_STARTUP_REJECTION_DIAGNOSTICS_ENABLED: invalidValue });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /MONGODB_STARTUP_REJECTION_DIAGNOSTICS_ENABLED must be either true or false/u);
  assert.equal(result.stderr.includes(invalidValue), false);
});
