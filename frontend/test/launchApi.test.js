import test from 'node:test';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { getLaunchStatus } from '../src/services/launchApi.js';

test('launch status uses the same-origin public endpoint without caching and accepts only boolean true', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ registrationEnabled: true, paidPurchasesEnabled: 1 }),
  }));
  try {
    assert.deepEqual(await getLaunchStatus(), { registrationEnabled: true, paidPurchasesEnabled: false });
    assert.equal(fetchMock.mock.calls[0].arguments[0], '/api/launch/status');
    assert.equal(fetchMock.mock.calls[0].arguments[1].credentials, 'same-origin');
    assert.equal(fetchMock.mock.calls[0].arguments[1].cache, 'no-store');
  } finally {
    fetchMock.mock.restore();
  }
});

test('launch status fails closed on HTTP, JSON, and network errors', async () => {
  let response = { ok: false, json: async () => ({ paidPurchasesEnabled: true }) };
  let shouldThrow = false;
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    if (shouldThrow) throw new Error('network failure');
    return response;
  });
  try {
    assert.deepEqual(await getLaunchStatus(), { registrationEnabled: false, paidPurchasesEnabled: false });
    response = { ok: true, json: async () => { throw new Error('invalid JSON'); } };
    assert.deepEqual(await getLaunchStatus(), { registrationEnabled: false, paidPurchasesEnabled: false });
    shouldThrow = true;
    assert.deepEqual(await getLaunchStatus(), { registrationEnabled: false, paidPurchasesEnabled: false });
  } finally {
    fetchMock.mock.restore();
  }
});
