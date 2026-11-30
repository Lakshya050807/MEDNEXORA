export const STARTUP_PHASE = Object.freeze({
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

const mongoDnsCodes = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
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
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTDOWN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'ETIMEDOUT',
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

export function classifyStartupError(phase, error) {
  const errorMetadata = collectErrorMetadata(error);
  const mongoCategory = mongoErrorCategory(errorMetadata);
  if (mongoCategory) return mongoCategory;
  return classifyStartupErrorWithoutMongo(phase);
}

export function createStartupDiagnostic(phase, error) {
  const safePhase = allowedPhases.has(phase) ? phase : 'unknown';
  const errorMetadata = collectErrorMetadata(error);
  const category = mongoErrorCategory(errorMetadata)
    ?? classifyStartupErrorWithoutMongo(safePhase);
  const safeCategory = allowedCategories.has(category) ? category : 'UNKNOWN';
  const diagnostic = { phase: safePhase, category: safeCategory };
  const mongoCode = safeMongoNumericCode(errorMetadata, safeCategory);

  if (mongoCode !== undefined) diagnostic.mongoCode = mongoCode;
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

export function logStartupDiagnostic(diagnostic, write = console.error) {
  const phaseValue = readProperty(diagnostic, 'phase');
  const categoryValue = readProperty(diagnostic, 'category');
  const safeDiagnostic = {
    phase: allowedPhases.has(phaseValue) ? phaseValue : 'unknown',
    category: allowedCategories.has(categoryValue) ? categoryValue : 'UNKNOWN',
  };
  const mongoCode = readProperty(diagnostic, 'mongoCode');

  if (safeDiagnostic.category === 'MONGODB_AUTH' && mongoCode === 18) {
    safeDiagnostic.mongoCode = 18;
  }

  write(JSON.stringify(safeDiagnostic));
  return safeDiagnostic;
}
