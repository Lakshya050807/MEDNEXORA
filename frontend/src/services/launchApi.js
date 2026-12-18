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

// Registration configuration was added after the currently deployed
// Production API. This strict reader is used only to render a closed state
// when that newer endpoint is missing; unlike getLaunchStatus it returns
// null unless the server supplies an explicit, well-formed response.
export async function getExplicitLaunchStatus({ signal } = {}) {
  let response;
  try {
    response = await fetch('/api/launch/status', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    return null;
  }

  if (!response.ok) return null;

  let payload;
  try {
    payload = await response.json();
  } catch {
    return null;
  }

  if (typeof payload?.registrationEnabled !== 'boolean'
    || typeof payload?.paidPurchasesEnabled !== 'boolean') return null;

  return {
    registrationEnabled: payload.registrationEnabled,
    paidPurchasesEnabled: payload.paidPurchasesEnabled,
  };
}
