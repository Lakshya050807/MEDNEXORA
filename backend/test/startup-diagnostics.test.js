import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyStartupError,
  createStartupDiagnostic,
  logStartupDiagnostic,
  STARTUP_PHASE,
} from '../src/startup-diagnostics.js';

function driverError(name, metadata = {}) {
  const error = new Error('sensitive error message must not be logged');
  error.name = name;
  Object.assign(error, metadata);
  return error;
}

const classificationCases = [
  ['MongoServerError authentication code', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoServerError', { code: 18, codeName: 'AuthenticationFailed' }), 'MONGODB_AUTH'],
  ['authentication code name', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoServerError', { codeName: 'AuthenticationFailed' }), 'MONGODB_AUTH'],
  ['nested authentication cause', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoNetworkError', { cause: driverError('MongoServerError', { code: 18 }) }), 'MONGODB_AUTH'],
  ['native DNS SRV not-found code', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('Error', { code: 'ENOTFOUND', syscall: 'querySrv' }), 'MONGODB_DNS_SRV'],
  ['temporary DNS failure in nested cause', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoNetworkError', { cause: driverError('Error', { code: 'EAI_AGAIN' }) }), 'MONGODB_DNS_SRV'],
  ['MongoDB driver server-selection error', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoServerSelectionError'), 'MONGODB_SERVER_SELECTION'],
  ['Mongoose server-selection wrapper', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongooseServerSelectionError'), 'MONGODB_SERVER_SELECTION'],
  ['MongoDB network error', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoNetworkError'), 'MONGODB_NETWORK'],
  ['native socket reset nested in driver error', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoNetworkError', { cause: driverError('Error', { code: 'ECONNRESET' }) }), 'MONGODB_NETWORK'],
  ['native socket timeout', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('Error', { code: 'ETIMEDOUT' }), 'MONGODB_NETWORK'],
  ['TLS certificate code', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('Error', { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }), 'MONGODB_TLS'],
  ['TLS cause under Mongoose topology wrapper', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongooseServerSelectionError', {
      cause: {
        servers: new Map([['server', { error: driverError('Error', { code: 'CERT_HAS_EXPIRED' }) }]]),
      },
    }), 'MONGODB_TLS'],
  ['MongoDB connection-string parse error', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoParseError'), 'MONGODB_INVALID_CONFIG'],
  ['MongoDB invalid argument error', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoInvalidArgumentError'), 'MONGODB_INVALID_CONFIG'],
  ['driver API error without identifying metadata remains unknown', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoAPIError'), 'UNKNOWN'],
  ['unrecognized numeric code remains unknown', STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoServerError', { code: 9001 }), 'UNKNOWN'],
  ['private storage phase', STARTUP_PHASE.PRIVATE_STORAGE_MOUNT,
    new Error('sensitive storage detail'), 'STORAGE_MOUNT'],
  ['index initialization phase', STARTUP_PHASE.MODEL_INITIALIZATION,
    new Error('sensitive index detail'), 'INDEX_INITIALIZATION'],
  ['reservation preflight phase', STARTUP_PHASE.RESERVATION_PREFLIGHT,
    new Error('sensitive data detail'), 'DATA_PREFLIGHT'],
  ['session store phase', STARTUP_PHASE.SESSION_STORE_READINESS,
    new Error('sensitive store detail'), 'SESSION_STORE'],
  ['HTTP server phase', STARTUP_PHASE.HTTP_LISTEN,
    new Error('sensitive listen detail'), 'HTTP_SERVER'],
  ['outbox phase', STARTUP_PHASE.OUTBOX_START,
    new Error('sensitive provider detail'), 'OUTBOX'],
  ['unknown phase and error', 'untrusted-phase',
    new Error('do not log this error'), 'UNKNOWN'],
];

for (const [label, phase, error, expected] of classificationCases) {
  test(`startup diagnostic classifies ${label}`, () => {
    assert.equal(classifyStartupError(phase, error), expected);
  });
}

test('authentication diagnostics log only the allowlisted numeric code', () => {
  const secretText = 'mongodb+srv://admin:very-secret@private-host/db?token=private';
  const error = driverError('MongoServerError', {
    code: 18,
    codeName: 'AuthenticationFailed',
    message: secretText,
    cause: driverError('Error', { message: secretText }),
  });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(diagnostic, {
    phase: 'mongodb_connect',
    category: 'MONGODB_AUTH',
    mongoCode: 18,
  });
  assert.deepEqual(lines, ['{"phase":"mongodb_connect","category":"MONGODB_AUTH","mongoCode":18}']);
  assert.equal(lines.some((line) => line.includes(secretText)), false);
  assert.deepEqual(Object.keys(diagnostic).sort(), ['category', 'mongoCode', 'phase']);
});

test('DNS, TLS, URI, selection and socket diagnostics never log string error codes', () => {
  for (const [code, expected] of [
    ['ENOTFOUND', 'MONGODB_DNS_SRV'],
    ['ERR_TLS_CERT_ALTNAME_INVALID', 'MONGODB_TLS'],
    ['ECONNRESET', 'MONGODB_NETWORK'],
  ]) {
    const diagnostic = createStartupDiagnostic(
      STARTUP_PHASE.MONGODB_CONNECT,
      driverError('Error', { code }),
    );
    const lines = [];
    logStartupDiagnostic(diagnostic, (line) => lines.push(line));
    assert.equal(diagnostic.category, expected);
    assert.equal(Object.hasOwn(diagnostic, 'mongoCode'), false);
    assert.equal(lines[0].includes(code), false);
  }
});

test('unknown diagnostic does not expose arbitrary numeric codes or error properties', () => {
  const secretText = 'mongodb+srv://user:password@host/private?credential=secret';
  const diagnostic = createStartupDiagnostic(
    STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoAPIError', { code: 9001, message: secretText, privateDetail: secretText }),
  );
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"mongodb_connect","category":"UNKNOWN"}']);
  assert.equal(lines[0].includes(secretText), false);
  assert.equal(Object.hasOwn(diagnostic, 'mongoCode'), false);
});

test('classifier never reads an error message', () => {
  const error = { name: 'MongoParseError' };
  Object.defineProperty(error, 'message', {
    get() { throw new Error('message getter must not be read'); },
  });

  assert.equal(classifyStartupError(STARTUP_PHASE.MONGODB_CONNECT, error), 'MONGODB_INVALID_CONFIG');
});

test('cyclic nested causes are bounded and still classify known metadata', () => {
  const outer = driverError('MongoNetworkError');
  const inner = driverError('Error', { code: 'EAI_AGAIN' });
  outer.cause = inner;
  inner.cause = outer;

  assert.equal(classifyStartupError(STARTUP_PHASE.MONGODB_CONNECT, outer), 'MONGODB_DNS_SRV');
});

test('diagnostic logger replaces unrecognized fields with fixed safe values', () => {
  const lines = [];

  logStartupDiagnostic({
    phase: 'credential-bearing phase',
    category: 'raw error text',
    mongoCode: 18,
    message: 'private detail',
  }, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"unknown","category":"UNKNOWN"}']);
});
