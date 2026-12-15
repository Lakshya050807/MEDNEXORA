export async function getLaunchStatus({ signal } = {}) {
  let response;
  try {
    response = await fetch('/api/launch/status', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    return { registrationEnabled: false, paidPurchasesEnabled: false };
  }

  if (!response.ok) return { registrationEnabled: false, paidPurchasesEnabled: false };

  let payload;
  try {
    payload = await response.json();
  } catch {
    return { registrationEnabled: false, paidPurchasesEnabled: false };
  }

  return {
    registrationEnabled: payload?.registrationEnabled === true,
    paidPurchasesEnabled: payload?.paidPurchasesEnabled === true,
  };
}
