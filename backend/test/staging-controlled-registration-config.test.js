import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const probe = "const { env } = await import('./src/config/env.js'); process.stdout.write(JSON.stringify({ enabled: env.stagingControlledRegistrationEnabled, allowlistCount: env.stagingRegistrationEmailAllowlist.length, publicRegistrationEnabled: env.publicRegistrationEnabled, paidPurchasesEnabled: env.paidPurchasesEnabled }));";
const baseEnv = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  WINDIR: process.env.WINDIR,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
  NODE_ENV: 'production',
  APP_ENV: 'staging',
  SESSION_SECRET: 'controlled-registration-test-session-secret-32-bytes',
  APP_ORIGIN: 'https://staging-preview.example.test',
  PRIVATE_STORAGE_DIR: resolve(tmpdir(), 'mednexora-controlled-registration-test-storage'),
  MONGODB_URI: 'mongodb+srv://test-user:test-password@cluster0.ccfmuuq.mongodb.net/mednexora_staging?retryWrites=true',
  RAZORPAY_MODE: 'test',
  PUBLIC_BETA_REGISTRATION_ENABLED: 'false',
  PUBLIC_BETA_PAID_PURCHASES_ENABLED: 'false',
  REGISTRATION_EMAIL_VERIFICATION_ENABLED: 'false',
  STAGING_RESTRICTED_REGISTRATION_ENABLED: 'false',
  RAILWAY_PROJECT_ID: '99479a36-f669-461f-ab58-38275adcf2f1',
  RAILWAY_ENVIRONMENT_ID: '72547f66-1e75-438d-a7e8-3e1cb3bda23d',
  RAILWAY_SERVICE_ID: '4cbd6830-66ae-403c-a53d-8d00239d8d31',
  RAILWAY_PROJECT_NAME: 'steadfast-energy',
  RAILWAY_ENVIRONMENT_NAME: 'staging',
  RAILWAY_SERVICE_NAME: 'MEDNEXORA-STAGING-API',
  DOTENV_CONFIG_PATH: resolve(process.cwd(), '.env.controlled-registration-test-does-not-exist'),
};
const enabled = {
  STAGING_CONTROLLED_REGISTRATION_ENABLED: 'true',
  STAGING_REGISTRATION_EMAIL_ALLOWLIST: ' Owner.Test@example.test, second@example.test,owner.test@example.test ',
};
const privateSentinel = 'owner.test@example.test';

function readConfig(overrides = {}, environment = baseEnv) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', probe], {
    cwd: process.cwd(),
    env: { ...environment, ...overrides },
    encoding: 'utf8',
  });
}

test('controlled registration defaults off and leaves public launch gates closed', () => {
  const result = readConfig();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    enabled: false,
    allowlistCount: 0,
    publicRegistrationEnabled: false,
    paidPurchasesEnabled: false,
  });
});

test('controlled registration accepts only the exact Staging service and database configuration without exposing allowlist entries', () => {
  const result = readConfig(enabled);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    enabled: true,
    allowlistCount: 2,
    publicRegistrationEnabled: false,
    paidPurchasesEnabled: false,
  });
  assert.equal(result.stdout.includes(privateSentinel), false);
  assert.equal(result.stdout.includes('test-password'), false);
  assert.equal(result.stdout.includes('mednexora_staging'), false);
});

test('controlled registration cannot be enabled outside APP_ENV=staging', () => {
  const result = readConfig(enabled, { ...baseEnv, APP_ENV: 'production' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /STAGING_CONTROLLED_REGISTRATION_ENABLED may only be enabled when APP_ENV=staging/u);
  assert.equal(result.stderr.includes('test-password'), false);
  assert.equal(result.stderr.includes(privateSentinel), false);
});

test('controlled registration rejects a non-approved Railway identity before accepting configuration', () => {
  for (const [name, value] of [
    ['RAILWAY_PROJECT_ID', 'wrong-project'],
    ['RAILWAY_ENVIRONMENT_ID', 'wrong-environment'],
    ['RAILWAY_SERVICE_ID', 'wrong-service'],
    ['RAILWAY_PROJECT_NAME', 'wrong-project-name'],
    ['RAILWAY_ENVIRONMENT_NAME', 'production'],
    ['RAILWAY_SERVICE_NAME', 'MEDNEXORA'],
  ]) {
    const result = readConfig(enabled, { ...baseEnv, [name]: value });
    assert.notEqual(result.status, 0, `${name} mismatch must be rejected`);
    assert.match(result.stderr, /verified MEDNEXORA Staging API Railway service/u);
    assert.equal(result.stderr.includes('test-password'), false);
  }
});

test('controlled registration rejects missing Railway identity and an incorrect MongoDB database or host', () => {
  const withoutServiceId = { ...baseEnv };
  delete withoutServiceId.RAILWAY_SERVICE_ID;
  const missing = readConfig(enabled, withoutServiceId);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /verified MEDNEXORA Staging API Railway service/u);

  for (const uri of [
    'mongodb+srv://test-user:test-password@cluster0.ccfmuuq.mongodb.net/other_database',
    'mongodb+srv://test-user:test-password@other.example.test/mednexora_staging',
    'mongodb://test-user:test-password@cluster0.ccfmuuq.mongodb.net/mednexora_staging',
    'mongodb+srv://malformed uri',
  ]) {
    const result = readConfig({ ...enabled, MONGODB_URI: uri });
    assert.notEqual(result.status, 0, 'unapproved MongoDB URI must be rejected');
    assert.match(result.stderr, /MONGODB_URI must target the approved Staging database/u);
    assert.equal(result.stderr.includes('test-password'), false);
    assert.equal(result.stderr.includes(uri), false);
  }
});

test('controlled registration requires a non-empty valid email allowlist and never echoes entries', () => {
  for (const list of ['', '   ', 'not-an-address', 'one@example.test,invalid', '*@example.test']) {
    const result = readConfig({
      STAGING_CONTROLLED_REGISTRATION_ENABLED: 'true',
      STAGING_REGISTRATION_EMAIL_ALLOWLIST: list,
    });
    assert.notEqual(result.status, 0, `invalid allowlist ${list} must be rejected`);
    assert.equal(result.stderr.includes(privateSentinel), false);
    assert.equal(result.stderr.includes('second@example.test'), false);
  }
});

test('controlled registration cannot overlap public registration, paid purchases, OTP, or invitation mode', () => {
  for (const [name, value] of [
    ['PUBLIC_BETA_REGISTRATION_ENABLED', 'true'],
    ['PUBLIC_BETA_PAID_PURCHASES_ENABLED', 'true'],
    ['REGISTRATION_EMAIL_VERIFICATION_ENABLED', 'true'],
    ['STAGING_RESTRICTED_REGISTRATION_ENABLED', 'true'],
  ]) {
    const result = readConfig({ ...enabled, [name]: value });
    assert.notEqual(result.status, 0, `${name} must be rejected with controlled registration`);
    assert.equal(result.stderr.includes(privateSentinel), false);
    assert.equal(result.stderr.includes('test-password'), false);
  }
});

test('controlled registration flag accepts only strict boolean syntax', () => {
  const result = readConfig({ STAGING_CONTROLLED_REGISTRATION_ENABLED: 'yes' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /STAGING_CONTROLLED_REGISTRATION_ENABLED must be either true or false/u);
});
