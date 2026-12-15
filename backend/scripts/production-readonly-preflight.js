import { pathToFileURL } from 'node:url';
import { runProductionReadonlyPreflight } from '../src/db/production-readonly-preflight.js';

const safeFailureCodes = new Set([
  'PRODUCTION_TARGET_IDENTITY_MISMATCH',
  'MALFORMED_MONGODB_URI',
  'AUDIT_DATABASE_TARGET_MISMATCH',
  'READ_ONLY_ROLE_NOT_CONFIRMED',
  'INDEX_INVENTORY_FAILED',
  'EXPECTED_COLLECTION_IS_VIEW',
  'RESERVATION_SCAN_LIMIT_EXCEEDED',
]);

export async function main() {
  try {
    const report = await runProductionReadonlyPreflight();
    console.log(JSON.stringify(report, null, 2));
    return 0;
  } catch (error) {
    const code = safeFailureCodes.has(error?.code) ? error.code : 'PREFLIGHT_FAILED';
    console.error(JSON.stringify({ ok: false, code, message: 'Read-only Production preflight stopped; no database writes were issued.' }));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
