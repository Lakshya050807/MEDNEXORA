import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  classifyStartupError,
  createStartupDiagnostic,
  logStartupDiagnostic,
  MONGO_REJECTION_DIAGNOSTIC,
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
    errorClasses: ['MongoServerError'],
    mongoCode: 18,
    mongoCodeName: 'AuthenticationFailed',
  });
  assert.deepEqual(lines, [
    '{"phase":"mongodb_connect","category":"MONGODB_AUTH","errorClasses":["MongoServerError"],"mongoCode":18,"mongoCodeName":"AuthenticationFailed"}',
  ]);
  assert.equal(lines.some((line) => line.includes(secretText)), false);
  assert.deepEqual(Object.keys(diagnostic).sort(), [
    'category', 'errorClasses', 'mongoCode', 'mongoCodeName', 'phase',
  ]);
});

test('DNS, TLS and socket diagnostics log only allowlisted system codes', () => {
  for (const [code, expected] of [
    ['ENOTFOUND', 'MONGODB_DNS_SRV'],
    ['EAI_FAIL', 'MONGODB_DNS_SRV'],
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
    assert.equal(JSON.parse(lines[0]).systemCode, code);
  }
});

test('unknown diagnostics keep UNKNOWN and omit arbitrary fields and non-server numeric codes', () => {
  const secretText = 'mongodb+srv://user:password@host/private?credential=secret';
  const diagnostic = createStartupDiagnostic(
    STARTUP_PHASE.MONGODB_CONNECT,
    driverError('MongoAPIError', { code: 9001, message: secretText, privateDetail: secretText }),
  );
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(lines, [
    '{"phase":"mongodb_connect","category":"UNKNOWN","errorClasses":["MongoAPIError"]}',
  ]);
  assert.equal(lines[0].includes(secretText), false);
  assert.equal(Object.hasOwn(diagnostic, 'mongoCode'), false);
});

test('real MongoDB server errors expose only allowlisted numeric code and code name', () => {
  const secretText = 'mongodb+srv://user:password@private-host/database?token=hidden';
  const error = new mongoose.mongo.MongoServerError({
    message: secretText,
    code: 8_000,
    codeName: 'BadValue',
  });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(diagnostic, {
    phase: 'mongodb_connect',
    category: 'UNKNOWN',
    errorClasses: ['MongoServerError'],
    mongoCode: 8_000,
    mongoCodeName: 'BadValue',
  });
  assert.equal(lines[0].includes(secretText), false);
  assert.equal(lines[0].includes('private-host'), false);
  assert.equal(lines[0].includes('password'), false);
});

test('different Atlas code 8000 messages remain UNKNOWN without structured auth evidence', () => {
  const messages = [
    'bad auth : authentication failed',
    'SCRAM failure: bad auth : authentication failed',
    'certificate validation failed mongodb+srv://user:secret@private-host',
  ];

  for (const message of messages) {
    const error = new mongoose.mongo.MongoServerError({
      message,
      code: 8_000,
      codeName: 'AtlasError',
    });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
    const lines = [];

    logStartupDiagnostic(diagnostic, (line) => lines.push(line));

    assert.deepEqual(diagnostic, {
      phase: 'mongodb_connect',
      category: 'UNKNOWN',
      errorClasses: ['MongoServerError'],
      mongoCode: 8_000,
      mongoCodeName: 'AtlasError',
    });
    assert.equal(lines[0].includes(message), false);
    assert.equal(lines[0].includes('private-host'), false);
    assert.equal(lines[0].includes('secret'), false);
  }
});

test('opt-in supplemental message diagnostics classify narrowly recognized MongoDB rejections', () => {
  const cases = [
    ['Authentication failed.', 'AUTH_REJECTED'],
    ['bad auth : authentication failed', 'AUTH_REJECTED'],
    [
      'connection() error occurred during connection handshake: auth error:sasl conversation error: unable to authenticate using mechanism"SCRAM-SHA-256": (AuthenticationFailed) Authentication failed.',
      'AUTH_REJECTED',
    ],
    [
      'not authorized on test to execute command { listCollections: 1, filter: {}, cursor: {} }',
      'AUTHORIZATION_REJECTED',
    ],
    [
      'command createSearchIndexes is not allowed in this Atlas tier(Unauthorized) not authorized on mednexora_staging to execute command createSearchIndexes',
      'AUTHORIZATION_REJECTED',
    ],
    ["no such command: 'diagnosticProbe'", 'OTHER_SERVER_REJECTION'],
  ];

  for (const [message, expected] of cases) {
    const error = new mongoose.mongo.MongoServerError({
      message,
      code: expected === 'OTHER_SERVER_REJECTION' ? 59 : 8_000,
      codeName: expected === 'OTHER_SERVER_REJECTION' ? 'CommandNotFound' : 'AtlasError',
    });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error, {
      appEnv: 'staging',
      mongoStartupRejectionDiagnosticsEnabled: true,
    });
    const lines = [];

    logStartupDiagnostic(diagnostic, (line) => lines.push(line), {
      appEnv: 'staging',
      mongoStartupRejectionDiagnosticsEnabled: true,
    });

    assert.equal(diagnostic.category, 'UNKNOWN');
    assert.equal(diagnostic.mongoRejection, expected);
    assert.deepEqual(JSON.parse(lines[0]), diagnostic);
    assert.equal(lines[0].includes(message), false);
  }
});

test('misleading, malformed, missing, and oversized MongoDB messages fail closed', () => {
  const messages = [
    'SCRAM failure: bad auth : authentication failed',
    'Authentication failed for user admin@private-host',
    'Request notes: not authorized on test to execute command find',
    8_000,
    { text: 'bad auth : authentication failed' },
    'bad auth : authentication failed'.padEnd(2_049, 'x'),
  ];

  for (const message of messages) {
    const error = driverError('MongoServerError', {
      code: 8_000,
      codeName: 'AtlasError',
      message,
    });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error, {
      appEnv: 'staging',
      mongoStartupRejectionDiagnosticsEnabled: true,
    });
    assert.equal(diagnostic.mongoRejection, 'UNRECOGNIZED');
    assert.equal(diagnostic.category, 'UNKNOWN');
  }

  const missingMessage = driverError('MongoServerError', { code: 8_000, codeName: 'AtlasError' });
  Object.defineProperty(missingMessage, 'message', { value: undefined });
  const missingDiagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, missingMessage, {
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });
  assert.equal(missingDiagnostic.mongoRejection, 'UNRECOGNIZED');

  const throwingMessage = driverError('MongoServerError', { code: 8_000, codeName: 'AtlasError' });
  Object.defineProperty(throwingMessage, 'message', {
    get() { throw new Error('private getter detail'); },
  });
  const throwingDiagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, throwingMessage, {
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });
  assert.equal(throwingDiagnostic.mongoRejection, 'UNRECOGNIZED');
});

test('supplemental diagnostics emit only a fixed enum and never response or message data', () => {
  const privateText = 'not authorized on test to execute command { find: 1, email: "student@example.test", host: "private-host", ip: "203.0.113.9", token: "reset-secret" }';
  const error = new mongoose.mongo.MongoServerError({
    message: privateText,
    code: 8_000,
    codeName: 'AtlasError',
    errorLabels: ['private-label'],
    privateDetail: privateText,
  });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error, {
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line), {
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });

  assert.deepEqual(JSON.parse(lines[0]), {
    phase: 'mongodb_connect',
    category: 'UNKNOWN',
    errorClasses: ['MongoServerError'],
    mongoCode: 8_000,
    mongoCodeName: 'AtlasError',
    mongoRejection: MONGO_REJECTION_DIAGNOSTIC.AUTHORIZATION_REJECTED,
  });
  for (const privateValue of [privateText, 'student@example.test', 'private-host', '203.0.113.9', 'reset-secret', 'private-label']) {
    assert.equal(lines[0].includes(privateValue), false);
  }
});

test('supplemental diagnostics are disabled by default and outside Staging', () => {
  const error = new mongoose.mongo.MongoServerError({
    message: 'bad auth : authentication failed',
    code: 8_000,
    codeName: 'AtlasError',
  });

  for (const options of [
    undefined,
    { appEnv: 'staging' },
    { appEnv: 'production', mongoStartupRejectionDiagnosticsEnabled: true },
    { appEnv: 'development', mongoStartupRejectionDiagnosticsEnabled: true },
  ]) {
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error, options);
    assert.equal(diagnostic.category, 'UNKNOWN');
    assert.equal(Object.hasOwn(diagnostic, 'mongoRejection'), false);
  }
});

test('logger requires the explicit Staging opt-in before emitting a supplemental enum', () => {
  const diagnostic = {
    phase: STARTUP_PHASE.MONGODB_CONNECT,
    category: 'UNKNOWN',
    mongoRejection: MONGO_REJECTION_DIAGNOSTIC.AUTH_REJECTED,
  };

  for (const options of [
    undefined,
    { appEnv: 'staging' },
    { appEnv: 'production', mongoStartupRejectionDiagnosticsEnabled: true },
    { appEnv: 'development', mongoStartupRejectionDiagnosticsEnabled: true },
  ]) {
    const lines = [];
    logStartupDiagnostic(diagnostic, (line) => lines.push(line), options);
    assert.deepEqual(lines, ['{"phase":"mongodb_connect","category":"UNKNOWN"}']);
  }

  const enabledLines = [];
  logStartupDiagnostic(diagnostic, (line) => enabledLines.push(line), {
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });
  assert.deepEqual(JSON.parse(enabledLines[0]), {
    phase: 'mongodb_connect',
    category: 'UNKNOWN',
    mongoRejection: MONGO_REJECTION_DIAGNOSTIC.AUTH_REJECTED,
  });
});

test('logger drops malformed supplemental enum values', () => {
  const lines = [];
  logStartupDiagnostic({
    phase: STARTUP_PHASE.MONGODB_CONNECT,
    category: 'UNKNOWN',
    mongoRejection: 'AUTH_REJECTED private-host',
    message: 'never log this',
  }, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"mongodb_connect","category":"UNKNOWN"}']);
});

test('unrelated Atlas code 8000 response remains UNKNOWN and never logs response details', () => {
  const privateDetails = 'certificate validation failed mongodb+srv://user:secret@private-host';
  const error = new mongoose.mongo.MongoServerError({
    message: privateDetails,
    code: 8_000,
    codeName: 'AtlasError',
    errorLabels: ['private-label'],
    privateDetail: privateDetails,
  });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(diagnostic, {
    phase: 'mongodb_connect',
    category: 'UNKNOWN',
    errorClasses: ['MongoServerError'],
    mongoCode: 8_000,
    mongoCodeName: 'AtlasError',
  });
  assert.equal(lines[0].includes(privateDetails), false);
  assert.equal(lines[0].includes('private-host'), false);
  assert.equal(lines[0].includes('private-label'), false);
});

test('malformed Atlas response fields and message getters fail closed', () => {
  const malformedMessages = [undefined, 8_000, { text: 'bad auth : authentication failed' }];
  for (const message of malformedMessages) {
    const error = driverError('MongoServerError', {
      code: 8_000,
      codeName: 'AtlasError',
      message,
    });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
    assert.equal(diagnostic.category, 'UNKNOWN');
    assert.equal(diagnostic.mongoCodeName, 'AtlasError');
  }

  for (const metadata of [
    { code: '8000', codeName: 'AtlasError' },
    { code: 8_000, codeName: { value: 'AtlasError' } },
    { code: 8_000, codeName: 'AtlasError;private' },
  ]) {
    const error = driverError('MongoServerError', {
      ...metadata,
      message: 'bad auth : authentication failed',
    });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
    assert.equal(diagnostic.category, 'UNKNOWN');
    if (metadata.codeName === 'AtlasError') {
      assert.equal(diagnostic.mongoCodeName, 'AtlasError');
      assert.equal(Object.hasOwn(diagnostic, 'mongoCode'), false);
    } else {
      assert.equal(Object.hasOwn(diagnostic, 'mongoCodeName'), false);
    }
  }

  const throwingGetter = driverError('MongoServerError', {
    code: 8_000,
    codeName: 'AtlasError',
  });
  Object.defineProperty(throwingGetter, 'message', {
    get() { throw new Error('sensitive getter failure'); },
  });
  const getterDiagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, throwingGetter);
  const lines = [];
  logStartupDiagnostic(getterDiagnostic, (line) => lines.push(line));
  assert.equal(getterDiagnostic.category, 'UNKNOWN');
  assert.equal(lines[0].includes('sensitive getter failure'), false);
});

test('Atlas authentication-looking phrase without matching structured fields remains UNKNOWN', () => {
  for (const metadata of [
    { code: 8_000, codeName: 'AtlasError', name: 'MongoAPIError' },
    { code: 8_000, codeName: 'BadValue', name: 'MongoServerError' },
    { code: 9_000, codeName: 'AtlasError', name: 'MongoServerError' },
  ]) {
    const error = driverError(metadata.name, {
      ...metadata,
      message: 'bad auth : authentication failed',
    });
    assert.equal(
      classifyStartupError(STARTUP_PHASE.MONGODB_CONNECT, error),
      'UNKNOWN',
    );
  }
});

test('real Mongoose and driver nested causes expose bounded safe class and socket metadata', () => {
  const secretText = 'mongodb+srv://user:password@private-host/database';
  const socketError = Object.assign(new Error(secretText), {
    code: 'ECONNREFUSED',
    syscall: 'connect',
    address: '203.0.113.42',
  });
  const networkError = new mongoose.mongo.MongoNetworkError(secretText, { cause: socketError });
  const selectionError = new mongoose.mongo.MongoServerSelectionError(secretText, { error: networkError });
  const mongooseError = new mongoose.Error.MongooseServerSelectionError().assimilateError(selectionError);
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, mongooseError);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.equal(diagnostic.category, 'MONGODB_NETWORK');
  assert.ok(diagnostic.errorClasses.includes('MongooseServerSelectionError'));
  assert.ok(diagnostic.errorClasses.includes('MongoNetworkError'));
  assert.equal(diagnostic.systemCode, 'ECONNREFUSED');
  assert.equal(diagnostic.systemCall, 'connect');
  assert.ok(diagnostic.errorClasses.length <= 5);
  assert.equal(lines[0].includes(secretText), false);
  assert.equal(lines[0].includes('203.0.113.42'), false);
});

test('real MongoSystemError exposes only its fixed class and allowlisted system code', () => {
  const secretText = 'mongodb+srv://user:password@private-host/database';
  const socketError = Object.assign(new Error(secretText), {
    code: 'ECONNRESET',
    syscall: 'read',
    address: '203.0.113.43',
  });
  const error = new mongoose.mongo.MongoSystemError(secretText, { error: socketError });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(diagnostic, {
    phase: 'mongodb_connect',
    category: 'MONGODB_NETWORK',
    errorClasses: ['MongoSystemError'],
    systemCode: 'ECONNRESET',
    systemCall: 'read',
  });
  assert.equal(lines[0].includes(secretText), false);
  assert.equal(lines[0].includes('203.0.113.43'), false);
});

test('system metadata and MongoDB code names require exact finite allowlist matches', () => {
  const error = driverError('MongoServerError', {
    code: 100_000,
    codeName: 'BadValue-private-host',
    cause: driverError('Error', {
      code: 'ECONNRESET-private-host',
      syscall: 'connect-private-host',
    }),
  });
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
  const lines = [];

  logStartupDiagnostic(diagnostic, (line) => lines.push(line));

  assert.deepEqual(diagnostic, {
    phase: 'mongodb_connect',
    category: 'UNKNOWN',
    errorClasses: ['MongoServerError'],
  });
  assert.equal(lines[0].includes('private-host'), false);
  assert.equal(lines[0].includes('100000'), false);
});

test('nested server errors keep their numeric code paired with the matching code name', () => {
  const outer = driverError('MongoServerError', { code: 8_000, codeName: 'BadValue' });
  const inner = driverError('MongoServerError', { code: 18, codeName: 'AuthenticationFailed' });
  outer.cause = inner;
  const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, outer);

  assert.equal(diagnostic.category, 'MONGODB_AUTH');
  assert.equal(diagnostic.mongoCode, 18);
  assert.equal(diagnostic.mongoCodeName, 'AuthenticationFailed');
});

test('untrusted error names and malformed numeric values are not emitted', () => {
  for (const code of ['18', -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 100_000]) {
    const error = driverError('MongoServerError', { code, codeName: 'BadValue;hidden' });
    const diagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, error);
    const lines = [];

    logStartupDiagnostic(diagnostic, (line) => lines.push(line));

    assert.deepEqual(diagnostic, {
      phase: 'mongodb_connect',
      category: 'UNKNOWN',
      errorClasses: ['MongoServerError'],
    });
    assert.equal(lines[0].includes('hidden'), false);
  }

  const untrustedName = driverError('MongoServerError@private-host', {
    code: 8_000,
    codeName: 'BadValue',
  });
  const untrustedDiagnostic = createStartupDiagnostic(STARTUP_PHASE.MONGODB_CONNECT, untrustedName);
  assert.equal(untrustedDiagnostic.category, 'UNKNOWN');
  assert.equal(Object.hasOwn(untrustedDiagnostic, 'errorClasses'), false);
  assert.equal(Object.hasOwn(untrustedDiagnostic, 'mongoCode'), false);
  assert.equal(Object.hasOwn(untrustedDiagnostic, 'mongoCodeName'), false);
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
    errorClasses: ['MongoServerError@private-host'],
    mongoCodeName: 'BadValue-private-host',
    systemCode: 'ECONNRESET-private-host',
    systemCall: 'connect-private-host',
    message: 'private detail',
  }, (line) => lines.push(line));

  assert.deepEqual(lines, ['{"phase":"unknown","category":"UNKNOWN"}']);
});

test('logger bounds and revalidates class arrays and ignores malformed lengths', () => {
  const lines = [];
  const classes = ['MongoServerError', 'MongoNetworkError', 'MongoAPIError', 'MongoParseError', 'MongoSystemError', 'MongoDriverError'];
  logStartupDiagnostic({
    phase: STARTUP_PHASE.MONGODB_CONNECT,
    category: 'UNKNOWN',
    errorClasses: classes,
    mongoCode: 4_321,
    mongoCodeName: 'BadValue',
  }, (line) => lines.push(line));

  const logged = JSON.parse(lines[0]);
  assert.equal(logged.errorClasses.length, 5);
  assert.equal(logged.mongoCode, 4_321);
  assert.equal(logged.mongoCodeName, 'BadValue');

  const malformedLines = [];
  const malformedClasses = new Proxy([], {
    get(target, property) {
      if (property === 'length') return 'not-a-number';
      return Reflect.get(target, property);
    },
  });
  logStartupDiagnostic({
    phase: STARTUP_PHASE.MONGODB_CONNECT,
    category: 'UNKNOWN',
    errorClasses: malformedClasses,
  }, (line) => malformedLines.push(line));
  assert.deepEqual(malformedLines, ['{"phase":"mongodb_connect","category":"UNKNOWN"}']);
});
