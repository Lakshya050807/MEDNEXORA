import test from 'node:test';
import assert from 'node:assert/strict';
import { isEntitlementExpired, isPaidAccessExpired, paidAccessExpiresAt } from '../src/services/examAccess.js';

const exam = (date) => ({ officialExamDate: { date } });

test('paid access remains valid through the full exam date in India', () => {
  const expiry = paidAccessExpiresAt(exam('2028-02-29'));
  assert.equal(expiry.toISOString(), '2028-02-29T18:30:00.000Z');
  assert.equal(isPaidAccessExpired(exam('2028-02-29'), new Date('2028-02-29T18:29:59.999Z')), false);
  assert.equal(isPaidAccessExpired(exam('2028-02-29'), new Date('2028-02-29T18:30:00.000Z')), true);
});

test('missing or malformed exam dates do not prematurely expire paid access', () => {
  assert.equal(paidAccessExpiresAt(null), null);
  assert.equal(paidAccessExpiresAt(exam('')), null);
  assert.equal(paidAccessExpiresAt(exam('2027-02-29')), null);
  assert.equal(isPaidAccessExpired(exam('2028-02-30'), new Date('2030-01-01T00:00:00Z')), false);
});

test('free entitlements never expire while paid entitlements expire after exam date', () => {
  const pastExam = exam('2026-12-01');
  assert.equal(isEntitlementExpired({ source: 'free' }, pastExam, new Date('2026-12-03T00:00:00Z')), false);
  assert.equal(isEntitlementExpired({ source: 'purchase' }, pastExam, new Date('2026-12-03T00:00:00Z')), true);
  assert.equal(isEntitlementExpired({ source: 'purchase' }, null, new Date('2030-01-01T00:00:00Z')), false);
});
