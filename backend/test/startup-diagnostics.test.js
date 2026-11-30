import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyStartupError,
  createStartupDiagnostic,
  logStartupDiagnostic,
  STARTUP_PHASE,
} from '../src/startup-diagnostics.js';

const classificationCases = [
  ['Mongo authentication code', STARTUP_PHASE.MONGODB_CONNECT, Object.assign(new Error('sensitive URI'), { code: 18 }), 'MONGODB_AUTH'],
  ['Mongo authentication code name', STARTUP_PHASE.MONGODB_CONNECT, Object.assign(new Error('sensitive URI'), { codeName: 'AuthenticationFailed' }), 'MONGODB_AUTH'],
  ['nested Mongo authentication cause', STARTUP_PHASE.MONGODB_CONNECT, Object.assign(new Error('sensitive outer error'), { cause: Object.assign(new Error('sensitive inner error'), { code: 18 }) }), 'MONGODB_AUTH'],
  ['Mongo network error', STARTUP_PHASE.MONGODB_CONNECT, Object.assign(new Error('credential-bearing URI'), { name: 'MongoServerSelectionError' }), 'MONGODB_NETWORK'],
  ['private storage phase', STARTUP_PHASE.PRIVATE_STORAGE_MOUNT, new Error('sensitive storage detail'), 'STORAGE_MOUNT'],
  ['index initialization phase', STARTUP_PHASE.MODEL_INITIALIZATION, new Error('sensitive index detail'), 'INDEX_INITIALIZATION'],
  ['reservation preflight phase', STARTUP_PHASE.RESERVATION_PREFLIGHT, new Error('sensitive data detail'), 'DATA_PREFLIGHT'],
  ['session store phase', STARTUP_PHASE.SESSION_STORE_READINESS, new Error('sensitive store detail'), 'SESSION_STORE'],
  ['HTTP server phase', STARTUP_PHASE.HTTP_LISTEN, new Error('sensitive listen detail'), 'HTTP_SERVER'],
  ['outbox phase', STARTUP_PHASE.OUTBOX_START, new Error('sensitive provider detail'), 'OUTBOX'],
  ['unknown Mongo connection error', STARTUP_PHASE.MONGODB_CONNECT, new Error('mongodb+srv://user:secret@host/db'), 'UNKNOWN'],
  ['unknown phase and error', 'untrusted-phase', new Error('do not log this error'), 'UNKNOWN'],
];

for (const [label, phase, error, expected] of classificationCases) {
  test(`startup diagnostic classifies ${label}`, () => {
    assert.equal(classifyStartupError(phase, error), expected);
  });
}

test('diagnostic logging emits only allowlisted phase and category, never error data', () => {
  const secretText = 'mongodb+srv://admin:very-secret@cluster.example/db?token=private';
  const diagnostic = createStartupDiagnostic(
    STARTUP_PHASE.MONGODB_CONNECT,
    Object.assign(new Error(secretText), { name: 'MongoNetworkError', message: secretText }),
  );
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"mongodb_connect","category":"MONGODB_NETWORK"}']);
  assert.equal(lines.some((line) => line.includes(secretText)), false);
  assert.equal(Object.keys(diagnostic).sort().join(','), 'category,phase');
});

test('diagnostic logger replaces unrecognized fields with fixed safe values', () => {
  const lines = [];

  logStartupDiagnostic({ phase: 'credential-bearing phase', category: 'raw error text', message: 'private' }, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"unknown","category":"UNKNOWN"}']);
});
