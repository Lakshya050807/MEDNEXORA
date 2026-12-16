import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStagingPreviewRedirectTarget,
  resolveStagingPreviewCanonicalConfig,
  STAGING_PREVIEW_BRANCH,
  STAGING_PREVIEW_BRANCH_ALIAS_HOST,
  STAGING_PREVIEW_BRANCH_ORIGIN,
} from '../src/utils/stagingPreviewOrigin.js';

const stagingBuild = {
  vercelEnvironment: 'preview',
  deploymentTarget: 'staging',
  gitBranch: STAGING_PREVIEW_BRANCH,
  deploymentUrl: 'mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app',
  branchUrl: STAGING_PREVIEW_BRANCH_ALIAS_HOST,
};

test('only the protected release-branch Staging Preview receives the stable branch origin', () => {
  assert.deepEqual(resolveStagingPreviewCanonicalConfig(stagingBuild), {
    deploymentOrigin: 'https://mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app',
    canonicalOrigin: STAGING_PREVIEW_BRANCH_ORIGIN,
  });
});

test('Production and non-release builds do not receive a Preview redirect target', () => {
  for (const config of [
    { ...stagingBuild, vercelEnvironment: 'production' },
    { ...stagingBuild, deploymentTarget: 'production' },
    { ...stagingBuild, gitBranch: 'main' },
    { ...stagingBuild, branchUrl: 'mednexora-shk6-git-other-branch-lakshya-a424.vercel.app' },
    { ...stagingBuild, deploymentUrl: 'attacker-3hdws30tz-lakshya-a424.vercel.app' },
    { ...stagingBuild, deploymentUrl: undefined },
  ]) {
    assert.equal(resolveStagingPreviewCanonicalConfig(config), null);
  }
});

test('the current immutable Preview URL redirects to its stable release-branch alias', () => {
  const previewConfig = resolveStagingPreviewCanonicalConfig(stagingBuild);
  const target = getStagingPreviewRedirectTarget({
    currentUrl: 'https://mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app/admin/login?from=preview#signin',
    previewConfig,
  });

  assert.equal(target, STAGING_PREVIEW_BRANCH_ORIGIN + '/admin/login?from=preview#signin');
});

test('a second legitimate deployment URL redirects using its own build metadata', () => {
  const secondDeploymentConfig = resolveStagingPreviewCanonicalConfig({
    ...stagingBuild,
    deploymentUrl: 'mednexora-shk6-o417iqfng-lakshya-a424.vercel.app',
  });

  assert.equal(getStagingPreviewRedirectTarget({
    currentUrl: 'https://mednexora-shk6-o417iqfng-lakshya-a424.vercel.app/register',
    previewConfig: secondDeploymentConfig,
  }), STAGING_PREVIEW_BRANCH_ORIGIN + '/register');
});

test('the stable branch domain does not redirect and preserves one canonical cookie origin', () => {
  const previewConfig = resolveStagingPreviewCanonicalConfig(stagingBuild);
  assert.equal(getStagingPreviewRedirectTarget({
    currentUrl: STAGING_PREVIEW_BRANCH_ORIGIN + '/admin/login',
    previewConfig,
  }), null);
});

test('other origins, spoofed Vercel hosts, HTTP URLs, and mismatched deployment metadata do not redirect', () => {
  const previewConfig = resolveStagingPreviewCanonicalConfig(stagingBuild);
  const rejected = [
    'https://mednexora.site/admin/login',
    'https://mednexora-8ams.vercel.app/admin/login',
    'https://mednexora-shk6.vercel.app/admin/login',
    'https://attacker-3hdws30tz-lakshya-a424.vercel.app/admin/login',
    'https://mednexora-shk6-3hdws30tz-attacker.vercel.app/admin/login',
    'https://mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app.evil.example/admin/login',
    'http://mednexora-shk6-3hdws30tz-lakshya-a424.vercel.app/admin/login',
    'not a URL',
  ];

  for (const currentUrl of rejected) {
    assert.equal(getStagingPreviewRedirectTarget({ currentUrl, previewConfig }), null, currentUrl);
  }
  assert.equal(getStagingPreviewRedirectTarget({
    currentUrl: 'https://mednexora-shk6-o417iqfng-lakshya-a424.vercel.app/register',
    previewConfig,
  }), null, 'an immutable host from another deployment must not use this deployment bundle’s target');
});