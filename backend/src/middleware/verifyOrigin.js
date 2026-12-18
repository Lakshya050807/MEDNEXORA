import { env } from '../config/env.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const knownFetchSiteCategories = new Set(['same-origin', 'same-site', 'cross-site', 'none']);

function fetchSiteCategory(value) {
  if (typeof value !== 'string' || !value) return 'missing';
  return knownFetchSiteCategories.has(value) ? value : 'other';
}

function logStagingAdminLoginOriginDecision(request, { origin, fetchSite, reason }) {
  if (!env.stagingOriginGuardDiagnosticsEnabled
    || request.method !== 'POST'
    || request.baseUrl !== '/api/admin'
    || request.path !== '/login') return;

  const originMatch = !origin ? 'missing' : origin === env.appOrigin ? 'match' : 'mismatch';
  console.info('[staging-origin-guard]', JSON.stringify({
    event: 'admin_login_origin_guard',
    originMatch,
    fetchSiteCategory: fetchSiteCategory(fetchSite),
    decision: reason === 'ALLOWED' ? 'allowed' : 'rejected',
    reason,
  }));
}

export function verifyOrigin(request, response, next) {
  if (safeMethods.has(request.method)) return next();
  const origin = request.get('origin');
  const fetchSite = request.get('sec-fetch-site');
  const reason = origin && origin !== env.appOrigin
    ? 'ORIGIN_MISMATCH'
    : fetchSite === 'cross-site'
      ? 'CROSS_SITE_FETCH'
      : env.nodeEnv === 'production' && !origin
        ? 'ORIGIN_MISSING'
        : 'ALLOWED';
  logStagingAdminLoginOriginDecision(request, { origin, fetchSite, reason });
  if (reason !== 'ALLOWED') {
    return response.status(403).json({ message: 'This request origin is not allowed.' });
  }
  return next();
}
