import test from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapFirstStagingAdmin, assertStagingAdminTarget } from '../scripts/create-staging-admin.js';
import { validateAdminAccountInput } from '../scripts/create-admin.js';

const stagingTarget = Object.freeze({
  appEnv: 'staging',
  mongoUri: 'mongodb+srv://test-user:test-password@cluster0.ccfmuuq.mongodb.net/mednexora_staging?retryWrites=true',
  railwayProjectId: '99479a36-f669-461f-ab58-38275adcf2f1',
  railwayEnvironmentId: '72547f66-1e75-438d-a7e8-3e1cb3bda23d',
  railwayServiceId: '4cbd6830-66ae-403c-a53d-8d00239d8d31',
  railwayProjectName: 'steadfast-energy',
  railwayEnvironmentName: 'staging',
  railwayServiceName: 'MEDNEXORA-STAGING-API',
});
const credentials = { name: 'Staging Admin', username: 'staging-admin', email: 'staging-admin@example.test', password: 'Test-only-password-2026!', confirmPassword: 'Test-only-password-2026!' };

function duplicateKey() {
  const error = new Error('private duplicate key details');
  error.code = 11000;
  return error;
}

function makeHarness({ adminExists = false, createAccount, failLockCleanup = false } = {}) {
  const lock = new Set();
  const calls = { connect: 0, disconnect: 0, inserts: 0, deletes: 0, creates: 0 };
  const UserModel = { async exists(filter) { return filter.role === 'admin' && adminExists ? { _id: 'private-id' } : null; } };
  const lockCollection = {
    async insertOne(document) {
      calls.inserts += 1;
      if (lock.has(document._id)) throw duplicateKey();
      lock.add(document._id);
    },
    async deleteOne(filter) { calls.deletes += 1; if (failLockCleanup) throw new Error('private cleanup failure'); lock.delete(filter._id); },
  };
  return {
    calls,
    lock,
    options: {
      target: stagingTarget,
      credentials,
      connect: async () => { calls.connect += 1; },
      disconnect: async () => { calls.disconnect += 1; },
      UserModel,
      getLockCollection: async () => lockCollection,
      createAccount: async () => { calls.creates += 1; if (createAccount) await createAccount(); },
    },
  };
}

test('only the exact Railway Staging API target and mednexora_staging database are accepted', () => {
  assert.equal(assertStagingAdminTarget(stagingTarget), true);
  for (const override of [
    { appEnv: 'production' },
    { appEnv: undefined },
    { railwayProjectId: 'another-project' },
    { railwayEnvironmentId: 'production-environment' },
    { railwayServiceId: 'production-service' },
    { railwayEnvironmentName: 'production' },
    { mongoUri: 'mongodb+srv://user:password@host.example.test/mednexora' },
    { mongoUri: 'mongodb+srv://user:password@host.example.test/mednexora_staging/extra' },
    { mongoUri: 'not-a-mongodb-uri' },
  ]) {
    assert.throws(() => assertStagingAdminTarget({ ...stagingTarget, ...override }));
  }
});

test('approved Atlas SRV hostname is required', () => {
  assert.equal(assertStagingAdminTarget(stagingTarget), true);
  assert.throws(
    () => assertStagingAdminTarget({
      ...stagingTarget,
      mongoUri: stagingTarget.mongoUri.replace('cluster0.ccfmuuq.mongodb.net', 'other-cluster.mongodb.net'),
    }),
    { code: 'STAGING_DATABASE_HOST_MISMATCH' },
  );
});

test('malformed and non-SRV MongoDB URIs are rejected', () => {
  assert.throws(
    () => assertStagingAdminTarget({ ...stagingTarget, mongoUri: 'mongodb+srv://[invalid/mednexora_staging' }),
    { code: 'STAGING_DATABASE_INVALID' },
  );
  assert.throws(() => assertStagingAdminTarget({ ...stagingTarget, mongoUri: 'mongodb+srv:///mednexora_staging' }));
  assert.throws(
    () => assertStagingAdminTarget({
      ...stagingTarget,
      mongoUri: stagingTarget.mongoUri.replace('mongodb+srv://', 'mongodb://'),
    }),
    { code: 'STAGING_DATABASE_HOST_MISMATCH' },
  );
});

test('wrong or incomplete target is rejected before any database connection', async () => {
  const harness = makeHarness();
  await assert.rejects(bootstrapFirstStagingAdmin({ ...harness.options, target: { ...stagingTarget, appEnv: 'production' } }));
  assert.deepEqual(harness.calls, { connect: 0, disconnect: 0, inserts: 0, deletes: 0, creates: 0 });
});

test('invalid account input is rejected before any database connection or write', async () => {
  const harness = makeHarness();
  await assert.rejects(bootstrapFirstStagingAdmin({ ...harness.options, credentials: { ...credentials, confirmPassword: 'different' } }), /Passwords do not match/u);
  assert.deepEqual(harness.calls, { connect: 0, disconnect: 0, inserts: 0, deletes: 0, creates: 0 });
});

test('shared account input validation does not return plaintext password fields', () => {
  const validated = validateAdminAccountInput(credentials);
  assert.deepEqual(validated, { fullName: 'Staging Admin', normalizedUsername: 'staging-admin', normalizedEmail: 'staging-admin@example.test' });
  assert.equal(Object.values(validated).includes(credentials.password), false);
  assert.equal('passwordValue' in validated, false);
  assert.equal('confirmation' in validated, false);
});

test('existing admin blocks bootstrap without changing accounts or creating a lock', async () => {
  const harness = makeHarness({ adminExists: true });
  let credentialPrompted = false;
  await assert.rejects(bootstrapFirstStagingAdmin({
    ...harness.options,
    credentials: async () => { credentialPrompted = true; return credentials; },
  }), { code: 'ADMIN_ALREADY_EXISTS' });
  assert.equal(harness.calls.connect, 1);
  assert.equal(credentialPrompted, false);
  assert.equal(harness.calls.inserts, 0);
  assert.equal(harness.calls.creates, 0);
  assert.equal(harness.calls.disconnect, 1);
});

test('a successful first Staging admin bootstrap creates one account and keeps the completion lock', async () => {
  const harness = makeHarness();
  const result = await bootstrapFirstStagingAdmin(harness.options);
  assert.deepEqual(result, { created: true });
  assert.equal(harness.calls.inserts, 1);
  assert.equal(harness.calls.creates, 1);
  assert.equal(harness.calls.deletes, 0);
  assert.equal(harness.lock.has('first-staging-admin'), true);
  assert.equal(harness.calls.disconnect, 1);
});

test('concurrent bootstrap attempts are serialized by the atomic lock', async () => {
  const harness = makeHarness();
  const results = await Promise.allSettled([
    bootstrapFirstStagingAdmin(harness.options),
    bootstrapFirstStagingAdmin(harness.options),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter((result) => result.status === 'rejected' && result.reason.code === 'BOOTSTRAP_LOCKED').length, 1);
  assert.equal(harness.calls.creates, 1);
});

test('failed account creation releases only the lock acquired by this invocation', async () => {
  const harness = makeHarness({ createAccount: async () => { throw new Error('private database detail'); } });
  await assert.rejects(bootstrapFirstStagingAdmin(harness.options));
  assert.equal(harness.calls.creates, 1);
  assert.equal(harness.calls.deletes, 1);
  assert.equal(harness.lock.has('first-staging-admin'), false);
});

test('lock cleanup failure returns a fixed safe diagnostic without the database error', async () => {
  const harness = makeHarness({
    createAccount: async () => { throw new Error('private database response and staging URI'); },
    failLockCleanup: true,
  });
  await assert.rejects(bootstrapFirstStagingAdmin(harness.options), (error) => {
    assert.equal(error.code, 'BOOTSTRAP_LOCK_CLEANUP_FAILED');
    assert.equal(error.message.includes('private database response'), false);
    assert.equal(error.message.includes('staging URI'), false);
    return true;
  });
});

test('a pre-existing lock fails closed and is never deleted by a competing attempt', async () => {
  const harness = makeHarness();
  harness.lock.add('first-staging-admin');
  await assert.rejects(bootstrapFirstStagingAdmin(harness.options), { code: 'BOOTSTRAP_LOCKED' });
  assert.equal(harness.calls.creates, 0);
  assert.equal(harness.calls.deletes, 0);
  assert.equal(harness.lock.has('first-staging-admin'), true);
});
