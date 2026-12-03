import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationMode, resolveRegistrationMode } from '../src/utils/registrationMode.js';

test('closed registration remains closed even when email verification is off', () => {
  assert.equal(resolveRegistrationMode({ registrationEmailVerificationEnabled: false }), registrationMode.CLOSED);
});

test('public registration reports explicit password-only or OTP mode only behind its server gate', () => {
  assert.equal(resolveRegistrationMode({ registrationEnabled: true }), registrationMode.PASSWORD_ONLY);
  assert.equal(resolveRegistrationMode({ registrationEnabled: true, registrationEmailVerificationEnabled: true }), registrationMode.EMAIL_VERIFICATION);
});

test('invitation registration remains OTP restricted and invalid combinations fail closed', () => {
  assert.equal(resolveRegistrationMode({ stagingRestrictedRegistrationEnabled: true, registrationEmailVerificationEnabled: true }), registrationMode.INVITATION_EMAIL_VERIFICATION);
  assert.equal(resolveRegistrationMode({ stagingRestrictedRegistrationEnabled: true }), registrationMode.CLOSED);
  assert.equal(resolveRegistrationMode({ registrationEnabled: true, stagingRestrictedRegistrationEnabled: true, registrationEmailVerificationEnabled: true }), registrationMode.CLOSED);
});

test('controlled password-only Staging mode requires an exact nonempty server allowlist and closed public gate', () => {
  assert.equal(resolveRegistrationMode({
    stagingControlledRegistrationEnabled: true,
    stagingRegistrationEmailAllowlist: ['approved@example.test'],
  }), registrationMode.CONTROLLED_PASSWORD_ONLY);
  assert.equal(resolveRegistrationMode({ stagingControlledRegistrationEnabled: true }), registrationMode.CLOSED);
  assert.equal(resolveRegistrationMode({
    registrationEnabled: true,
    stagingControlledRegistrationEnabled: true,
    stagingRegistrationEmailAllowlist: ['approved@example.test'],
  }), registrationMode.CLOSED);
  assert.equal(resolveRegistrationMode({
    stagingControlledRegistrationEnabled: true,
    registrationEmailVerificationEnabled: true,
    stagingRegistrationEmailAllowlist: ['approved@example.test'],
  }), registrationMode.CLOSED);
});
