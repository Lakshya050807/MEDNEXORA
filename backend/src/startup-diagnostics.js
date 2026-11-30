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
  'MONGODB_NETWORK',
  'STORAGE_MOUNT',
  'INDEX_INITIALIZATION',
  'DATA_PREFLIGHT',
  'SESSION_STORE',
  'HTTP_SERVER',
  'OUTBOX',
  'UNKNOWN',
]);

const mongoAuthenticationNames = new Set([
  'MongoAuthenticationError',
  'MongoServerAuthenticationError',
]);
const mongoNetworkNames = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongoTimeoutError',
  'MongooseServerSelectionError',
  'MongoTopologyClosedError',
  'MongoPoolClearedError',
]);

function readProperty(value, property) {
  try {
    return value?.[property];
  } catch {
    return undefined;
  }
}

function getErrorChain(error) {
  const chain = [];
  const seen = new Set();
  let current = error;

  // Inspect only bounded, structured error metadata for classification. None
  // of these objects or their messages are returned or logged.
  for (let depth = 0; depth < 5 && current && (typeof current === 'object' || typeof current === 'function'); depth += 1) {
    if (seen.has(current)) break;
    seen.add(current);
    chain.push(current);
    current = readProperty(current, 'cause');
  }
  return chain;
}

function mongoErrorCategory(error) {
  const chain = getErrorChain(error);
  if (chain.some((item) => readProperty(item, 'code') === 18
    || readProperty(item, 'codeName') === 'AuthenticationFailed'
    || mongoAuthenticationNames.has(readProperty(item, 'name')))) {
    return 'MONGODB_AUTH';
  }
  if (chain.some((item) => mongoNetworkNames.has(readProperty(item, 'name')))) {
    return 'MONGODB_NETWORK';
  }
  return undefined;
}

export function classifyStartupError(phase, error) {
  const mongoCategory = mongoErrorCategory(error);
  if (mongoCategory) return mongoCategory;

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

export function createStartupDiagnostic(phase, error) {
  const safePhase = allowedPhases.has(phase) ? phase : 'unknown';
  const category = classifyStartupError(safePhase, error);
  return Object.freeze({
    phase: safePhase,
    category: allowedCategories.has(category) ? category : 'UNKNOWN',
  });
}

export function logStartupDiagnostic(diagnostic, write = console.error) {
  const phaseValue = readProperty(diagnostic, 'phase');
  const categoryValue = readProperty(diagnostic, 'category');
  const safeDiagnostic = {
    phase: allowedPhases.has(phaseValue) ? phaseValue : 'unknown',
    category: allowedCategories.has(categoryValue) ? categoryValue : 'UNKNOWN',
  };
  write(JSON.stringify(safeDiagnostic));
  return safeDiagnostic;
}
