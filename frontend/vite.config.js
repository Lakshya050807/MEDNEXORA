import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolveStagingPreviewCanonicalConfig } from './src/utils/stagingPreviewOrigin.js';

export default defineConfig(({ mode }) => {
  const configEnv = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    define: {
      // This public build metadata is emitted only for the protected release-branch
      // Preview. Production and other branches receive null.
      __MEDNEXORA_STAGING_PREVIEW_CANONICAL_CONFIG__: JSON.stringify(resolveStagingPreviewCanonicalConfig({
        vercelEnvironment: process.env.VERCEL_ENV,
        deploymentTarget: process.env.MEDNEXORA_DEPLOYMENT_TARGET,
        gitBranch: process.env.VERCEL_GIT_COMMIT_REF,
        deploymentUrl: process.env.VERCEL_URL,
        branchUrl: process.env.VERCEL_BRANCH_URL,
      })),
    },
    server: {
      proxy: {
        '/api': {
          target: configEnv.API_PROXY_TARGET ?? process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:5000',
          changeOrigin: false,
        },
      },
    },
  };
});

