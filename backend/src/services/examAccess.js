/**
 * Paid preparation access remains valid through the complete official exam
 * date in India. It expires at 00:00 IST on the following calendar day.
 *
 * A missing date means the authority has not published a verified date yet;
 * in that case access does not expire. Free entitlements are never date-limited.
 */
export function paidAccessExpiresAt(exam) {
  const value = exam?.officialExamDate?.date;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return null;

  const utcMidnight = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(utcMidnight.getTime()) || utcMidnight.toISOString().slice(0, 10) !== value) return null;

  // 00:00 IST on the day after the exam = 18:30 UTC on the exam date.
  return new Date(`${value}T18:30:00.000Z`);
}

export function isPaidAccessExpired(exam, now = new Date()) {
  const expiresAt = paidAccessExpiresAt(exam);
  if (!expiresAt) return false;
  const currentTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Number.isFinite(currentTime) && currentTime >= expiresAt.getTime();
}

export function isEntitlementExpired(access, exam, now = new Date()) {
  return access?.source !== 'free' && isPaidAccessExpired(exam, now);
}
