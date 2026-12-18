/**
 * Email ownership is required unless the server explicitly recorded that the
 * account was created under the password-only registration policy. This does
 * not mark the address as verified.
 */
export function isStudentEmailEligible(user) {
  if (user?.emailVerified === true) return true;
  return user?.emailVerified === false && user?.emailVerificationPolicy === 'password_only';
}
