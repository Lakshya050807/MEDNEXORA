import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './admin.css';
import { getStagingPreviewRedirectTarget } from './utils/stagingPreviewOrigin.js';

const stagingPreviewRedirectTarget = getStagingPreviewRedirectTarget({
  currentUrl: window.location.href,
  previewConfig: __MEDNEXORA_STAGING_PREVIEW_CANONICAL_CONFIG__,
});

if (stagingPreviewRedirectTarget) {
  // Keep the browser on Vercel's stable, SSO-protected branch alias so the
  // backend's exact APP_ORIGIN check and host-only session cookie stay aligned.
  window.location.replace(stagingPreviewRedirectTarget);
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
