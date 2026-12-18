import test from 'node:test';
import assert from 'node:assert/strict';
import User from '../src/models/User.js';
import { isStudentEmailEligible } from '../src/utils/studentEmailEligibility.js';

test('verified accounts remain eligible regardless of legacy policy field state', () => {
  assert.equal(isStudentEmailEligible({ emailVerified: true }), true);
  assert.equal(isStudentEmailEligible({ emailVerified: true, emailVerificationPolicy: 'required' }), true);
});

test('only an explicitly marked unverified password-only account is email-eligible', () => {
  assert.equal(isStudentEmailEligible({ emailVerified: false, emailVerificationPolicy: 'password_only' }), true);
  assert.equal(isStudentEmailEligible({ emailVerified: false, emailVerificationPolicy: 'required' }), false);
  assert.equal(isStudentEmailEligible({ emailVerified: false, emailVerificationPolicy: 'unexpected_policy_value' }), false);
  assert.equal(isStudentEmailEligible({ emailVerified: false }), false);
  assert.equal(isStudentEmailEligible({ emailVerificationPolicy: 'password_only' }), false);
  assert.equal(isStudentEmailEligible(null), false);
});

test('new and legacy User documents default the persisted policy to verification-required', () => {
  const policyPath = User.schema.path('emailVerificationPolicy');
  assert.equal(policyPath.defaultValue, 'required');
  assert.equal(policyPath.options.immutable, true);

  const newAccount = new User({
    name: 'New Student',
    email: 'new@example.test',
    passwordHash: 'not-a-real-password-hash',
    role: 'student',
    emailVerified: false,
  });
  assert.equal(newAccount.emailVerificationPolicy, 'required');

  const legacy = User.hydrate({
    _id: '507f1f77bcf86cd799439011',
    name: 'Legacy Student',
    email: 'legacy@example.test',
    passwordHash: 'not-a-real-password-hash',
    role: 'student',
    emailVerified: false,
  });
  assert.equal(legacy.emailVerificationPolicy, undefined);
  assert.equal(isStudentEmailEligible(legacy), false);
});
