class AuthApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      ...options,
      cache: 'no-store',
    });
  } catch {
    throw new AuthApiError('MEDNEXORA could not be reached. Please check your connection and try again.', 0);
  }

  if (response.status === 204) return null;

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new AuthApiError(payload?.message || 'Something went wrong. Please try again later.', response.status);
  }
  return payload;
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function readPrivateResource(productId, { signal } = {}) {
  let response;
  try {
    response = await fetch(`/api/student/resources/${encodeURIComponent(productId)}/read`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
      headers: { Accept: 'application/pdf, application/json' },
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new AuthApiError('The private resource could not be reached. Please try again.', 0);
  }

  if (!response.ok) {
    let payload;
    try { payload = await response.json(); } catch { payload = null; }
    throw new AuthApiError(payload?.message || 'This resource is not available to your account.', response.status);
  }

  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/pdf') {
    throw new AuthApiError('The requested resource is not available as a PDF.', response.status);
  }
  return response.blob();
}

export const authApi = {
  register: (details) => postJson('/auth/register', details),
  requestPasswordReset: (email) => postJson('/auth/forgot-password', { email }),
  resetPassword: (details) => postJson('/auth/reset-password', details),
  login: (credentials) => postJson('/auth/login', credentials),
  logout: () => postJson('/auth/logout', {}),
  currentUser: () => request('/auth/me'),
  studentDashboard: () => request('/student/dashboard'),
  readPrivateResource,
  claimFreeMaterial: (productId) => postJson(`/student/resources/${encodeURIComponent(productId)}/access`, {}),
};

export { AuthApiError };
