export const registrationMode = Object.freeze({
  CLOSED: 'closed',
  PASSWORD_ONLY: 'password_only',
  EMAIL_VERIFICATION: 'email_verification',
  INVITATION_EMAIL_VERIFICATION: 'invitation_email_verification',
  CONTROLLED_PASSWORD_ONLY: 'controlled_password_only',
});

export function resolveRegistrationMode({
  registrationEnabled = false,
  stagingRestrictedRegistrationEnabled = false,
  stagingControlledRegistrationEnabled = false,
  registrationEmailVerificationEnabled = false,
  stagingRegistrationEmailAllowlist = [],
} = {}) {
  const publicEnabled = registrationEnabled === true;
  const restrictedEnabled = stagingRestrictedRegistrationEnabled === true;
  const controlledEnabled = stagingControlledRegistrationEnabled === true;
  const verificationEnabled = registrationEmailVerificationEnabled === true;

  if (controlledEnabled) {
    if (publicEnabled || restrictedEnabled || verificationEnabled
      || !Array.isArray(stagingRegistrationEmailAllowlist)
      || stagingRegistrationEmailAllowlist.length === 0) {
      return registrationMode.CLOSED;
    }
    return registrationMode.CONTROLLED_PASSWORD_ONLY;
  }

  if (restrictedEnabled) {
    if (publicEnabled || !verificationEnabled) return registrationMode.CLOSED;
    return registrationMode.INVITATION_EMAIL_VERIFICATION;
  }

  if (!publicEnabled) return registrationMode.CLOSED;
  return verificationEnabled
    ? registrationMode.EMAIL_VERIFICATION
    : registrationMode.PASSWORD_ONLY;
}
