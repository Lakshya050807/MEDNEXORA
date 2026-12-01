export const STARTUP_PHASE = Object.freeze({
  MODULE_EVALUATION: 'module_evaluation',
  PRIVATE_STORAGE_MOUNT: 'private_storage_mount',
  MONGODB_CONNECT: 'mongodb_connect',
  PRIMARY_EXAM_INDEX: 'primary_exam_index',
  RESERVATION_PREFLIGHT: 'reservation_preflight',
  MODEL_INITIALIZATION: 'model_initialization',
  SESSION_STORE_CREATE: 'session_store_create',
  SESSION_STORE_READINESS: 'session_store_readiness',
  APP_CREATION: 'app_creation',
  HTTP_LISTEN: 'http_listen',
  POST_LISTEN_SETUP: 'post_listen_setup',
  OUTBOX_START: 'outbox_start',
});

const allowedPhases = new Set(Object.values(STARTUP_PHASE));
const allowedCategories = new Set([
  'MONGODB_AUTH',
  'MONGODB_DNS_SRV',
  'MONGODB_SERVER_SELECTION',
  'MONGODB_NETWORK',
  'MONGODB_TLS',
  'MONGODB_INVALID_CONFIG',
  'STORAGE_MOUNT',
  'INDEX_INITIALIZATION',
  'DATA_PREFLIGHT',
  'SESSION_STORE',
  'HTTP_SERVER',
  'OUTBOX',
  'UNKNOWN',
]);

export const MONGO_REJECTION_DIAGNOSTIC = Object.freeze({
  AUTH_REJECTED: 'AUTH_REJECTED',
  AUTHORIZATION_REJECTED: 'AUTHORIZATION_REJECTED',
  OTHER_SERVER_REJECTION: 'OTHER_SERVER_REJECTION',
  UNRECOGNIZED: 'UNRECOGNIZED',
});
const allowedMongoRejectionDiagnostics = new Set(Object.values(MONGO_REJECTION_DIAGNOSTIC));
const MAX_SERVER_REJECTION_MESSAGE_LENGTH = 2_048;
const mongoAuthenticationMessagePatterns = [
  /^authentication failed\.?$/iu,
  /^bad auth\s*:\s*authentication failed\.?$/iu,
  /^connection\(\) error occurred during connection handshake:\s*auth error:sasl conversation error:\s*unable to authenticate using mechanism\s*"?SCRAM-(?:SHA-1|SHA-256)"?:\s*\(AuthenticationFailed\)\s*Authentication failed\.?$/iu,
];
const mongoAuthorizationMessagePatterns = [
  /^not authorized on [A-Za-z0-9_.$-]{1,64} to execute command [A-Za-z][A-Za-z0-9]*(?: \{[^\r\n]{0,512}\})?$/iu,
  /^not authorized on [A-Za-z0-9_.$-]{1,64} to execute command \{\s*[A-Za-z][A-Za-z0-9]*:\s*[^\r\n]{0,512}\}$/iu,
  /^not authorized to execute command [A-Za-z][A-Za-z0-9]*(?: \{[^\r\n]{0,512}\})?$/iu,
  /^command [A-Za-z][A-Za-z0-9]* is not allowed in this Atlas tier\(Unauthorized\) not authorized on [A-Za-z0-9_.$-]{1,64} to execute command [A-Za-z][A-Za-z0-9]*$/iu,
];
const mongoOtherServerRejectionMessagePatterns = [
  /^no such command:\s*(?:'[A-Za-z][A-Za-z0-9]*'|"[A-Za-z][A-Za-z0-9]*"|[A-Za-z][A-Za-z0-9]*)$/iu,
];

// MongoDB 7.8.0 reports authentication failures as MongoServerError with
// code 18 / codeName AuthenticationFailed. Older names are retained for
// compatible wrappers, but arbitrary codes and names are never logged.
const mongoAuthenticationCodes = new Set([18]);
const mongoAuthenticationCodeNames = new Set(['AuthenticationFailed']);
const mongoAuthenticationNames = new Set([
  'MongoAuthenticationError',
  'MongoServerAuthenticationError',
  'MongoMissingCredentialsError',
]);

// These names are emitted only when an error's `name` exactly matches this
// fixed set. The metadata is diagnostic context, not a classification input.
const allowedErrorClasses = new Set([
  'MongooseError',
  'MongooseServerSelectionError',
  'MongoAuthenticationError',
  'MongoServerAuthenticationError',
  'MongoMissingCredentialsError',
  'MongoAPIError',
  'MongoAWSError',
  'MongoAzureError',
  'MongoBatchReExecutionError',
  'MongoBulkWriteError',
  'MongoChangeStreamError',
  'MongoClientBulkWriteCursorError',
  'MongoClientBulkWriteError',
  'MongoClientBulkWriteExecutionError',
  'MongoClientClosedError',
  'MongoCompatibilityError',
  'MongoCryptAzureKMSRequestError',
  'MongoCryptCreateDataKeyError',
  'MongoCryptCreateEncryptedCollectionError',
  'MongoCryptError',
  'MongoCryptInvalidArgumentError',
  'MongoCryptKMSRequestNetworkTimeoutError',
  'MongoCursorExhaustedError',
  'MongoCursorInUseError',
  'MongoDecompressionError',
  'MongoDriverError',
  'MongoError',
  'MongoExpiredSessionError',
  'MongoGCPError',
  'MongoGridFSChunkError',
  'MongoGridFSStreamError',
  'MongoInvalidArgumentError',
  'MongoKerberosError',
  'MongoMissingDependencyError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoOIDCError',
  'MongoOperationTimeoutError',
  'MongoParseError',
  'MongoRuntimeError',
  'MongoServerClosedError',
  'MongoServerError',
  'MongoServerSelectionError',
  'MongoStalePrimaryError',
  'MongoSystemError',
  'MongoTopologyClosedError',
  'MongoPoolClearedError',
  'MongoTailableCursorError',
  'MongoTimeoutError',
  'MongoTransactionError',
  'MongoUnexpectedServerResponseError',
  'MongoWriteConcernError',
  'TypeError',
  'RangeError',
  'SyntaxError',
]);

const mongoServerMetadataClasses = new Set([
  'MongoServerError',
  'MongoWriteConcernError',
  'MongoBulkWriteError',
]);

const mongoCodeNames = new Set([
  'AtlasError',
  'AuthenticationFailed',
  'Unauthorized',
  'BadValue',
  'InvalidOptions',
  'InvalidNamespace',
  'CommandNotFound',
  'HostUnreachable',
  'NetworkTimeout',
  'ShutdownInProgress',
  'PrimarySteppedDown',
  'ExceededTimeLimit',
  'NotWritablePrimary',
  'InterruptedAtShutdown',
  'InternalError',
]);

const MAX_LOGGED_ERROR_CLASSES = 5;
const MAX_MONGO_ERROR_CODE = 99_999;

const mongoDnsCodes = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'EAI_FAIL',
  'EAI_NONAME',
  'ESERVFAIL',
  'ENODATA',
  'ENOTIMP',
  'EBADRESP',
]);
const mongoDnsSyscalls = new Set(['getaddrinfo', 'queryA', 'queryAAAA', 'querySrv', 'queryTxt']);

const mongoTlsCodes = new Set([
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ERR_TLS_CERT_SIGNATURE_ALGORITHM_UNSUPPORTED',
  'ERR_TLS_INVALID_PROTOCOL_VERSION',
  'ERR_TLS_HANDSHAKE_TIMEOUT',
  'ERR_SSL_WRONG_VERSION_NUMBER',
  'ERR_SSL_TLSV1_ALERT_UNKNOWN_CA',
  'ERR_SSL_TLSV1_ALERT_CERTIFICATE_UNKNOWN',
  'ERR_SSL_TLSV1_ALERT_CERTIFICATE_EXPIRED',
  'ERR_SSL_TLSV1_ALERT_BAD_CERTIFICATE',
]);

const mongoInvalidConfigNames = new Set([
  'MongoParseError',
  'MongoInvalidArgumentError',
]);
const mongoServerSelectionNames = new Set([
  'MongoServerSelectionError',
  'MongooseServerSelectionError',
]);
const mongoNetworkNames = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoTimeoutError',
  'MongoTopologyClosedError',
  'MongoPoolClearedError',
]);
const mongoSocketCodes = new Set([
  'EACCES',
  'EPERM',
  'EADDRNOTAVAIL',
  'EADDRINUSE',
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTDOWN',
  'EHOSTUNREACH',
  'ENETDOWN',
  'ENETUNREACH',
  'EPIPE',
  'ETIMEDOUT',
]);
const allowedSystemCodes = new Set([
  ...mongoDnsCodes,
  ...mongoTlsCodes,
  ...mongoSocketCodes,
]);
const allowedSystemCalls = new Set([
  'connect',
  'getaddrinfo',
  'queryA',
  'queryAAAA',
  'querySrv',
  'queryTxt',
  'read',
  'write',
]);

const MAX_ERROR_METADATA_NODES = 32;
const MAX_TOPOLOGY_SERVERS = 8;

function isObjectLike(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function');
}

function readProperty(value, property) {
  try {
    return value?.[property];
  } catch {
    return undefined;
  }
}

function collectErrorMetadata(error) {
  const pending = [error];
  const collected = [];
  const seen = new Set();

  while (pending.length > 0 && collected.length < MAX_ERROR_METADATA_NODES) {
    const current = pending.shift();
    if (!isObjectLike(current) || seen.has(current)) continue;

    seen.add(current);
    collected.push(current);

    const cause = readProperty(current, 'cause');
    if (isObjectLike(cause)) pending.push(cause);

    // Mongoose 9.12.2 wraps MongoServerSelectionError and sets `cause` to a
    // TopologyDescription. The MongoDB driver stores per-server errors under
    // that description's Map. Traverse only those bounded error references;
    // never inspect or serialize host descriptions or arbitrary error fields.
    const reason = readProperty(current, 'reason');
    if (isObjectLike(reason)) {
      pending.push(reason);
      const reasonError = readProperty(reason, 'error');
      if (isObjectLike(reasonError)) pending.push(reasonError);

      const servers = readProperty(reason, 'servers');
      if (servers instanceof Map) {
        try {
          let count = 0;
          for (const server of servers.values()) {
            if (count >= MAX_TOPOLOGY_SERVERS) break;
            count += 1;
            const serverError = readProperty(server, 'error');
            if (isObjectLike(serverError)) pending.push(serverError);
          }
        } catch {
          // A malformed or hostile metadata object is ignored safely.
        }
      }
    }

    const servers = readProperty(current, 'servers');
    if (servers instanceof Map) {
      try {
        let count = 0;
        for (const server of servers.values()) {
          if (count >= MAX_TOPOLOGY_SERVERS) break;
          count += 1;
          const serverError = readProperty(server, 'error');
          if (isObjectLike(serverError)) pending.push(serverError);
        }
      } catch {
        // A malformed or hostile metadata object is ignored safely.
      }
    }
  }

  return collected;
}

function metadataIncludes(chain, property, acceptedValues) {
  return chain.some((item) => acceptedValues.has(readProperty(item, property)));
}

function mongoErrorCategory(chain) {
  // Prefer a specific underlying cause over its broader selection/network
  // wrapper, while reading only fixed metadata fields.
  if (metadataIncludes(chain, 'code', mongoAuthenticationCodes)
    || metadataIncludes(chain, 'codeName', mongoAuthenticationCodeNames)
    || metadataIncludes(chain, 'name', mongoAuthenticationNames)) {
    return 'MONGODB_AUTH';
  }

  if (metadataIncludes(chain, 'code', mongoDnsCodes)
    || metadataIncludes(chain, 'syscall', mongoDnsSyscalls)) {
    return 'MONGODB_DNS_SRV';
  }

  if (metadataIncludes(chain, 'code', mongoTlsCodes)) {
    return 'MONGODB_TLS';
  }

  if (metadataIncludes(chain, 'name', mongoInvalidConfigNames)) {
    return 'MONGODB_INVALID_CONFIG';
  }

  if (metadataIncludes(chain, 'name', mongoNetworkNames)
    || metadataIncludes(chain, 'code', mongoSocketCodes)) {
    return 'MONGODB_NETWORK';
  }

  if (metadataIncludes(chain, 'name', mongoServerSelectionNames)) {
    // The driver exposes a server-selection error type, but not a stable
    // structured field that proves every such failure was a timeout.
    return 'MONGODB_SERVER_SELECTION';
  }

  return undefined;
}

function safeMongoNumericCode(chain, category) {
  if (category !== 'MONGODB_AUTH') return undefined;
  return metadataIncludes(chain, 'code', mongoAuthenticationCodes) ? 18 : undefined;
}

function safeErrorClasses(chain) {
  const classes = [];

  for (const item of chain) {
    const name = readProperty(item, 'name');
    if (allowedErrorClasses.has(name) && !classes.includes(name)) {
      classes.push(name);
      if (classes.length >= MAX_LOGGED_ERROR_CLASSES) break;
    }
  }

  return classes;
}

function isSafeMongoCode(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_MONGO_ERROR_CODE;
}

function safeMongoServerMetadata(chain, category) {
  let firstCandidate;

  for (const item of chain) {
    if (!mongoServerMetadataClasses.has(readProperty(item, 'name'))) continue;

    const code = readProperty(item, 'code');
    const codeName = readProperty(item, 'codeName');
    const candidate = {};
    if (isSafeMongoCode(code)) candidate.mongoCode = code;
    if (mongoCodeNames.has(codeName)) candidate.mongoCodeName = codeName;
    if (Object.keys(candidate).length === 0) continue;

    if (category === 'MONGODB_AUTH'
      && (code === 18 || codeName === 'AuthenticationFailed')) {
      return {
        mongoCode: code === 18 ? 18 : undefined,
        mongoCodeName: codeName === 'AuthenticationFailed' ? codeName : undefined,
      };
    }
    if (!firstCandidate) firstCandidate = candidate;
  }

  return firstCandidate ?? {};
}

function safeSystemMetadata(chain) {
  const metadata = {};

  for (const item of chain) {
    const code = readProperty(item, 'code');
    const syscall = readProperty(item, 'syscall');

    if (metadata.systemCode === undefined && allowedSystemCodes.has(code)) {
      metadata.systemCode = code;
    }
    if (metadata.systemCall === undefined && allowedSystemCalls.has(syscall)) {
      metadata.systemCall = syscall;
    }
    if (metadata.systemCode !== undefined && metadata.systemCall !== undefined) break;
  }

  return metadata;
}

function classifyMongoServerRejectionMessage(chain) {
  let otherServerRejectionMatched = false;

  for (const item of chain) {
    if (readProperty(item, 'name') !== 'MongoServerError') continue;
    const message = readProperty(item, 'message');
    if (typeof message !== 'string' || message.length === 0
      || message.length > MAX_SERVER_REJECTION_MESSAGE_LENGTH) continue;

    if (mongoAuthenticationMessagePatterns.some((pattern) => pattern.test(message))) {
      return MONGO_REJECTION_DIAGNOSTIC.AUTH_REJECTED;
    }
    if (mongoAuthorizationMessagePatterns.some((pattern) => pattern.test(message))) {
      return MONGO_REJECTION_DIAGNOSTIC.AUTHORIZATION_REJECTED;
    }
    if (mongoOtherServerRejectionMessagePatterns.some((pattern) => pattern.test(message))) {
      otherServerRejectionMatched = true;
    }
  }

  return otherServerRejectionMatched
    ? MONGO_REJECTION_DIAGNOSTIC.OTHER_SERVER_REJECTION
    : MONGO_REJECTION_DIAGNOSTIC.UNRECOGNIZED;
}

export function classifyStartupError(phase, error) {
  const errorMetadata = collectErrorMetadata(error);
  const mongoCategory = phase === STARTUP_PHASE.MONGODB_CONNECT
    ? mongoErrorCategory(errorMetadata)
    : undefined;
  if (mongoCategory) return mongoCategory;
  return classifyStartupErrorWithoutMongo(phase);
}

export function createStartupDiagnostic(phase, error, {
  appEnv,
  mongoStartupRejectionDiagnosticsEnabled = false,
} = {}) {
  const safePhase = allowedPhases.has(phase) ? phase : 'unknown';
  const errorMetadata = collectErrorMetadata(error);
  const category = (safePhase === STARTUP_PHASE.MONGODB_CONNECT
    ? mongoErrorCategory(errorMetadata)
    : undefined)
    ?? classifyStartupErrorWithoutMongo(safePhase);
  const safeCategory = allowedCategories.has(category) ? category : 'UNKNOWN';
  const diagnostic = { phase: safePhase, category: safeCategory };
  const errorClasses = safeErrorClasses(errorMetadata);
  const mongoServerMetadata = safeMongoServerMetadata(errorMetadata, safeCategory);
  const systemMetadata = safeSystemMetadata(errorMetadata);
  const mongoCode = safeMongoNumericCode(errorMetadata, safeCategory)
    ?? mongoServerMetadata.mongoCode;

  if (errorClasses.length > 0) diagnostic.errorClasses = Object.freeze(errorClasses);
  if (mongoCode !== undefined) diagnostic.mongoCode = mongoCode;
  if (mongoServerMetadata.mongoCodeName !== undefined
    && (mongoServerMetadata.mongoCode === mongoCode
      || (safeCategory === 'MONGODB_AUTH'
        && mongoServerMetadata.mongoCodeName === 'AuthenticationFailed'))) {
    diagnostic.mongoCodeName = mongoServerMetadata.mongoCodeName;
  }
  if (systemMetadata.systemCode !== undefined) diagnostic.systemCode = systemMetadata.systemCode;
  if (systemMetadata.systemCall !== undefined) diagnostic.systemCall = systemMetadata.systemCall;
  if (safePhase === STARTUP_PHASE.MONGODB_CONNECT
    && appEnv === 'staging'
    && mongoStartupRejectionDiagnosticsEnabled === true) {
    // Only inspect a bounded MongoServerError.message in memory. The message,
    // errorResponse, and all other raw fields are never copied into diagnostics.
    diagnostic.mongoRejection = classifyMongoServerRejectionMessage(errorMetadata);
  }
  return Object.freeze(diagnostic);
}

function classifyStartupErrorWithoutMongo(phase) {
  switch (phase) {
    case STARTUP_PHASE.PRIVATE_STORAGE_MOUNT:
      return 'STORAGE_MOUNT';
    case STARTUP_PHASE.PRIMARY_EXAM_INDEX:
    case STARTUP_PHASE.MODEL_INITIALIZATION:
      return 'INDEX_INITIALIZATION';
    case STARTUP_PHASE.RESERVATION_PREFLIGHT:
      return 'DATA_PREFLIGHT';
    case STARTUP_PHASE.SESSION_STORE_CREATE:
    case STARTUP_PHASE.SESSION_STORE_READINESS:
      return 'SESSION_STORE';
    case STARTUP_PHASE.APP_CREATION:
    case STARTUP_PHASE.HTTP_LISTEN:
    case STARTUP_PHASE.POST_LISTEN_SETUP:
      return 'HTTP_SERVER';
    case STARTUP_PHASE.OUTBOX_START:
      return 'OUTBOX';
    default:
      return 'UNKNOWN';
  }
}

export function logStartupDiagnostic(diagnostic, write = console.error, {
  appEnv,
  mongoStartupRejectionDiagnosticsEnabled = false,
} = {}) {
  const phaseValue = readProperty(diagnostic, 'phase');
  const categoryValue = readProperty(diagnostic, 'category');
  const safeDiagnostic = {
    phase: allowedPhases.has(phaseValue) ? phaseValue : 'unknown',
    category: allowedCategories.has(categoryValue) ? categoryValue : 'UNKNOWN',
  };
  const errorClassesValue = readProperty(diagnostic, 'errorClasses');
  const safeClasses = [];
  if (Array.isArray(errorClassesValue)) {
    const lengthValue = readProperty(errorClassesValue, 'length');
    if (Number.isInteger(lengthValue) && lengthValue >= 0) {
      const length = Math.min(lengthValue, MAX_LOGGED_ERROR_CLASSES);
      for (let index = 0; index < length; index += 1) {
        const name = readProperty(errorClassesValue, index);
        if (allowedErrorClasses.has(name) && !safeClasses.includes(name)) safeClasses.push(name);
      }
    }
  }
  if (safeClasses.length > 0) safeDiagnostic.errorClasses = safeClasses;

  const mongoCode = readProperty(diagnostic, 'mongoCode');
  const hasMongoServerClass = safeClasses.some((name) => mongoServerMetadataClasses.has(name));
  const mongoCodeName = readProperty(diagnostic, 'mongoCodeName');
  const systemCode = readProperty(diagnostic, 'systemCode');
  const systemCall = readProperty(diagnostic, 'systemCall');

  if (safeDiagnostic.category === 'MONGODB_AUTH' && mongoCode === 18) {
    safeDiagnostic.mongoCode = 18;
  } else if (hasMongoServerClass && isSafeMongoCode(mongoCode)) {
    safeDiagnostic.mongoCode = mongoCode;
  }
  if (hasMongoServerClass && mongoCodeNames.has(mongoCodeName)) {
    safeDiagnostic.mongoCodeName = mongoCodeName;
  }
  if (allowedSystemCodes.has(systemCode)) safeDiagnostic.systemCode = systemCode;
  if (allowedSystemCalls.has(systemCall)) safeDiagnostic.systemCall = systemCall;
  const mongoRejection = readProperty(diagnostic, 'mongoRejection');
  if (safeDiagnostic.phase === STARTUP_PHASE.MONGODB_CONNECT
    && appEnv === 'staging'
    && mongoStartupRejectionDiagnosticsEnabled === true
    && allowedMongoRejectionDiagnostics.has(mongoRejection)) {
    safeDiagnostic.mongoRejection = mongoRejection;
  }

  write(JSON.stringify(safeDiagnostic));
  return safeDiagnostic;
}
