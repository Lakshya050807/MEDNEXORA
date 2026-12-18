export const STAGING_PREVIEW_BRANCH = 'launch/production-merge-20261214';
export const STAGING_PREVIEW_BRANCH_ALIAS_HOST = 'mednexora-shk6-git-launch-production-merge-ab5f0e-lakshya-a424.vercel.app';
export const STAGING_PREVIEW_BRANCH_ORIGIN = 'https://' + STAGING_PREVIEW_BRANCH_ALIAS_HOST;

const stagingProjectDeploymentHostPattern = /^mednexora-shk6-[a-z0-9]{9}-lakshya-a424\.vercel\.app$/u;

export function resolveStagingPreviewCanonicalConfig({
  vercelEnvironment,
  deploymentTarget,
  gitBranch,
  deploymentUrl,
  branchUrl,
} = {}) {
  if (vercelEnvironment !== 'preview'
    || deploymentTarget !== 'staging'
    || gitBranch !== STAGING_PREVIEW_BRANCH
    || typeof deploymentUrl !== 'string'
    || !stagingProjectDeploymentHostPattern.test(deploymentUrl.trim().toLowerCase())
    || typeof branchUrl !== 'string'
    || branchUrl.trim().toLowerCase() !== STAGING_PREVIEW_BRANCH_ALIAS_HOST) {
    return null;
  }

  return {
    deploymentOrigin: 'https://' + deploymentUrl.trim().toLowerCase(),
    canonicalOrigin: STAGING_PREVIEW_BRANCH_ORIGIN,
  };
}

export function getStagingPreviewRedirectTarget({ currentUrl, previewConfig } = {}) {
  if (!previewConfig
    || previewConfig.canonicalOrigin !== STAGING_PREVIEW_BRANCH_ORIGIN
    || typeof previewConfig.deploymentOrigin !== 'string'
    || typeof currentUrl !== 'string') return null;

  let current;
  let deploymentOrigin;
  try {
    current = new URL(currentUrl);
    deploymentOrigin = new URL(previewConfig.deploymentOrigin);
  } catch {
    return null;
  }

  if (deploymentOrigin.protocol !== 'https:'
    || deploymentOrigin.origin !== previewConfig.deploymentOrigin
    || current.protocol !== 'https:'
    || current.username
    || current.password
    || current.origin !== deploymentOrigin.origin
    || current.origin === previewConfig.canonicalOrigin) {
    return null;
  }

  return previewConfig.canonicalOrigin + current.pathname + current.search + current.hash;
}