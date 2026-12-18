import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { startApiServer } from '../src/server-lifecycle.js';

function createHarness({
  listenError,
  readinessError,
  initError,
  workerStartError,
  workerStopBehavior,
  storageMountError,
  dbConnectError,
  primaryIndexError,
  reservationCheckError,
  sessionStoreCreateError,
  appCreationError,
  nodeEnv = 'test',
  appEnv = 'test',
  mongoStartupRejectionDiagnosticsEnabled = false,
  delayServerClose = false,
  onListening,
  onStartupFailure,
} = {}) {
  const events = [];
  const diagnostics = [];
  const server = new EventEmitter();
  server.listening = false;
  let delayedCloseCallback;
  const completeServerClose = () => {
    const callback = delayedCloseCallback;
    delayedCloseCallback = undefined;
    callback?.();
  };
  server.close = (callback) => {
    events.push('server-close-start');
    server.listening = false;
    const completeClose = () => {
      events.push('server-close-complete');
      callback?.();
    };
    if (delayServerClose) delayedCloseCallback = completeClose;
    else queueMicrotask(completeClose);
    return server;
  };

  const store = {
    get(sid, callback) {
      assert.match(sid, /^startup-readiness-/u);
      events.push('session-store-ready');
      callback(readinessError ?? null, null);
    },
    async close() { events.push('session-store-close'); },
  };
  const emailOutbox = {
    async start() {
      events.push('worker-start');
      if (workerStartError) throw workerStartError;
    },
    stop() {
      events.push('worker-stop');
      if (workerStopBehavior === 'throw') throw new Error('simulated worker stop throw');
      if (workerStopBehavior === 'reject') return Promise.reject(new Error('simulated worker stop rejection'));
    },
  };
  const mongooseClient = {
    connection: {
      name: 'mednexora_lifecycle_test',
      getClient() { return {}; },
    },
    async connect(uri) {
      events.push(`db-connect:${uri}`);
      if (dbConnectError) throw dbConnectError;
    },
    async disconnect() { events.push('db-disconnect'); },
  };
  const models = Array.from({ length: 2 }, (_, index) => ({
    async init() {
      events.push(`model-init-${index}`);
      if (index === 1 && initError) throw initError;
    },
  }));
  const createApp = () => {
    if (appCreationError) throw appCreationError;
    return {
      locals: { emailOutbox },
      listen(port) {
        events.push(`listen:${port}`);
        process.nextTick(() => {
          if (listenError) {
            events.push('listen-error');
            server.emit('error', listenError);
          } else {
            server.listening = true;
            events.push('listening');
            server.emit('listening');
          }
        });
        return server;
      },
    };
  };
  const mongoStoreFactory = {
    create(options) {
      assert.equal(options.collectionName, 'sessions');
      assert.equal(options.autoRemove, 'native');
      events.push('session-store-create');
      if (sessionStoreCreateError) throw sessionStoreCreateError;
      return store;
    },
  };

  const start = () => startApiServer({
    mongooseClient,
    envConfig: {
      mongoUri: 'mongodb://test-only',
      sessionMaxAgeMs: 60_000,
      port: 8080,
      nodeEnv,
      appEnv,
      mongoStartupRejectionDiagnosticsEnabled,
      privateStorageDir: '/tmp/test-private-files',
    },
    MongoStoreFactory: mongoStoreFactory,
    createApp,
    ExamModel: { id: 'Exam' },
    OrderModel: { id: 'Order' },
    models,
    async ensurePrimaryExamIndex() {
      events.push('primary-index-check');
      if (primaryIndexError) throw primaryIndexError;
    },
    async ensurePurchaseReservationBackfill() {
      events.push('reservation-check');
      if (reservationCheckError) throw reservationCheckError;
    },
    async assertPrivateStorageMount() {
      events.push('storage-mount-check');
      if (storageMountError) throw storageMountError;
    },
    onStartupFailure: onStartupFailure ?? ((diagnostic) => diagnostics.push(diagnostic)),
    onListening: onListening ?? (() => {
      events.push('post-listen-setup');
      return () => events.push('post-listen-cleanup');
    }),
  });

  return { diagnostics, events, server, store, start, completeServerClose };
}

test('worker starts only after the HTTP server emits listening and normal startup completes', async () => {
  const { events, server, start } = createHarness();
  const runtime = await start();

  assert.equal(runtime.server, server);
  assert.ok(events.indexOf('storage-mount-check') < events.findIndex((event) => event.startsWith('db-connect:')));
  assert.ok(events.indexOf('session-store-ready') < events.indexOf('listen:8080'));
  assert.ok(events.indexOf('listening') < events.indexOf('post-listen-setup'));
  assert.ok(events.indexOf('post-listen-setup') < events.indexOf('worker-start'));
  assert.equal(events.includes('db-disconnect'), false);
  server.close(() => {});
});

test('a failed production storage-mount check stops startup before MongoDB connects', async () => {
  const failure = new Error('simulated missing private storage mount');
  const { events, start } = createHarness({ storageMountError: failure, nodeEnv: 'production' });

  await assert.rejects(start(), (error) => error === failure);
  assert.equal(events.includes('storage-mount-check'), true);
  assert.equal(events.some((event) => event.startsWith('db-connect:')), false);
  assert.equal(events.some((event) => event.startsWith('model-init-')), false);
  assert.equal(events.includes('worker-start'), false);
  assert.ok(events.includes('db-disconnect'));
});

test('a server startup error prevents worker start and closes initialized resources', async () => {
  const failure = Object.assign(new Error('simulated listen failure'), { code: 'EADDRINUSE' });
  const { events, start } = createHarness({ listenError: failure });

  await assert.rejects(start(), (error) => error === failure);
  assert.equal(events.includes('worker-start'), false);
  assert.ok(events.includes('server-close-start'));
  assert.ok(events.includes('session-store-close'));
  assert.ok(events.includes('db-disconnect'));
});

test('session-store readiness failure closes the store and database before listening', async () => {
  const failure = new Error('simulated session-store readiness failure');
  const { events, start } = createHarness({ readinessError: failure });

  await assert.rejects(start(), (error) => error === failure);
  assert.equal(events.some((event) => event.startsWith('listen:')), false);
  assert.equal(events.includes('worker-start'), false);
  assert.ok(events.includes('session-store-close'));
  assert.ok(events.includes('db-disconnect'));
});

test('model initialization failure waits for initializers then disconnects without creating the worker', async () => {
  const failure = new Error('simulated model index initialization failure');
  const { events, start } = createHarness({ initError: failure });

  await assert.rejects(start(), (error) => error === failure);
  assert.ok(events.includes('model-init-0'));
  assert.ok(events.includes('model-init-1'));
  assert.equal(events.includes('session-store-create'), false);
  assert.equal(events.includes('worker-start'), false);
  assert.ok(events.includes('db-disconnect'));
});

test('worker is stopped and all resources close if a post-listen worker startup step fails', async () => {
  const failure = new Error('simulated partial worker startup failure');
  const { events, start } = createHarness({ workerStartError: failure });

  await assert.rejects(start(), (error) => error === failure);
  assert.ok(events.indexOf('listening') < events.indexOf('worker-start'));
  assert.ok(events.indexOf('worker-start') < events.indexOf('worker-stop'));
  assert.ok(events.includes('server-close-start'));
  assert.ok(events.includes('session-store-close'));
  assert.ok(events.includes('db-disconnect'));
  assert.ok(events.includes('post-listen-cleanup'));
  assert.equal(events.filter((event) => event === 'worker-stop').length, 1);
});

test('startup failure stops the worker before a delayed HTTP close callback completes', async () => {
  const failure = new Error('simulated partial worker startup failure');
  const { events, start, completeServerClose } = createHarness({
    workerStartError: failure,
    delayServerClose: true,
  });

  const startup = start();
  await new Promise((resolve) => setImmediate(resolve));

  assert.ok(events.indexOf('worker-stop') < events.indexOf('server-close-start'));
  assert.equal(events.includes('server-close-complete'), false);
  assert.equal(events.filter((event) => event === 'worker-stop').length, 1);

  completeServerClose();
  await assert.rejects(startup, (error) => error === failure);
  assert.ok(events.indexOf('server-close-complete') < events.indexOf('session-store-close'));
  assert.ok(events.includes('db-disconnect'));
});

for (const workerStopBehavior of ['throw', 'reject']) {
  test(`startup cleanup continues when worker stop ${workerStopBehavior}s`, async () => {
    const failure = new Error('simulated partial worker startup failure');
    const { events, start } = createHarness({ workerStartError: failure, workerStopBehavior });

    await assert.rejects(start(), (error) => error === failure);
    assert.equal(events.filter((event) => event === 'worker-stop').length, 1);
    assert.ok(events.includes('server-close-start'));
    assert.ok(events.includes('server-close-complete'));
    assert.ok(events.includes('session-store-close'));
    assert.ok(events.includes('db-disconnect'));
  });
}

test('a post-listen setup failure cleans the listener and initialized resources without starting the worker', async () => {
  const failure = new Error('simulated post-listen setup failure');
  const { events, start } = createHarness({ onListening() { throw failure; } });

  await assert.rejects(start(), (error) => error === failure);
  assert.ok(events.indexOf('listening') < events.indexOf('server-close-start'));
  assert.equal(events.includes('worker-start'), false);
  assert.ok(events.includes('session-store-close'));
  assert.ok(events.includes('db-disconnect'));
});

const postListenSetupFailure = new Error('signal setup detail');
const startupPhaseCases = [
  {
    name: 'private storage mount verification',
    options: { storageMountError: new Error('private mount detail') },
    expected: { phase: 'private_storage_mount', category: 'STORAGE_MOUNT' },
  },
  {
    name: 'MongoDB authentication',
    options: { dbConnectError: Object.assign(new Error('credential-bearing URI'), { code: 18 }) },
    expected: { phase: 'mongodb_connect', category: 'MONGODB_AUTH', mongoCode: 18 },
  },
  {
    name: 'MongoDB network selection',
    options: { dbConnectError: Object.assign(new Error('network details'), { name: 'MongoServerSelectionError' }) },
    expected: {
      phase: 'mongodb_connect',
      category: 'MONGODB_SERVER_SELECTION',
      errorClasses: ['MongoServerSelectionError'],
    },
  },
  {
    name: 'unknown MongoDB server error with safe metadata',
    options: {
      dbConnectError: Object.assign(new Error('sensitive server details'), {
        name: 'MongoServerError',
        code: 8_000,
        codeName: 'BadValue',
      }),
    },
    expected: {
      phase: 'mongodb_connect',
      category: 'UNKNOWN',
      errorClasses: ['MongoServerError'],
      mongoCode: 8_000,
      mongoCodeName: 'BadValue',
    },
  },
  {
    name: 'primary exam index check',
    options: { primaryIndexError: new Error('index detail') },
    expected: { phase: 'primary_exam_index', category: 'INDEX_INITIALIZATION' },
  },
  {
    name: 'reservation data preflight',
    options: { reservationCheckError: new Error('reservation detail') },
    expected: { phase: 'reservation_preflight', category: 'DATA_PREFLIGHT' },
  },
  {
    name: 'model index initialization',
    options: { initError: new Error('model index detail') },
    expected: { phase: 'model_initialization', category: 'INDEX_INITIALIZATION' },
  },
  {
    name: 'session store creation',
    options: { sessionStoreCreateError: new Error('store construction detail') },
    expected: { phase: 'session_store_create', category: 'SESSION_STORE' },
  },
  {
    name: 'session store readiness',
    options: { readinessError: new Error('store readiness detail') },
    expected: { phase: 'session_store_readiness', category: 'SESSION_STORE' },
  },
  {
    name: 'application construction',
    options: { appCreationError: new Error('app construction detail') },
    expected: { phase: 'app_creation', category: 'HTTP_SERVER' },
  },
  {
    name: 'HTTP listen',
    options: { listenError: Object.assign(new Error('listen detail'), { code: 'EADDRINUSE' }) },
    expected: { phase: 'http_listen', category: 'HTTP_SERVER', systemCode: 'EADDRINUSE' },
  },
  {
    name: 'post-listen setup',
    options: { onListening() { throw postListenSetupFailure; } },
    failure: postListenSetupFailure,
    expected: { phase: 'post_listen_setup', category: 'HTTP_SERVER' },
  },
  {
    name: 'email outbox startup',
    options: { workerStartError: new Error('provider detail') },
    expected: { phase: 'outbox_start', category: 'OUTBOX' },
  },
  {
    name: 'unrecognized MongoDB startup error',
    options: { dbConnectError: new Error('mongodb+srv://user:password@host/database') },
    expected: { phase: 'mongodb_connect', category: 'UNKNOWN' },
  },
];

for (const scenario of startupPhaseCases) {
  test(`startup diagnostics identify ${scenario.name}`, async () => {
    const { diagnostics, start } = createHarness(scenario.options);
    const failure = scenario.failure ?? Object.values(scenario.options).find((value) => value instanceof Error)
      ?? new Error('simulated startup failure');

    await assert.rejects(start(), (error) => error === failure);
    assert.deepEqual(diagnostics, [scenario.expected]);
  });
}

test('a diagnostic callback failure cannot replace the startup error or interrupt cleanup', async () => {
  const failure = new Error('original startup failure');
  const { events, start } = createHarness({
    storageMountError: failure,
    onStartupFailure() { throw new Error('must not be logged'); },
  });

  await assert.rejects(start(), (error) => error === failure);
  assert.ok(events.includes('db-disconnect'));
});

test('opted-in Staging startup adds a supplemental rejection enum without changing UNKNOWN category', async () => {
  const failure = Object.assign(new Error('bad auth : authentication failed'), {
    name: 'MongoServerError',
    code: 8_000,
    codeName: 'AtlasError',
  });
  const { diagnostics, start } = createHarness({
    dbConnectError: failure,
    appEnv: 'staging',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });

  await assert.rejects(start(), (error) => error === failure);
  assert.equal(diagnostics[0].phase, 'mongodb_connect');
  assert.equal(diagnostics[0].category, 'UNKNOWN');
  assert.equal(diagnostics[0].mongoRejection, 'AUTH_REJECTED');
});

test('the lifecycle refuses supplemental rejection diagnostics outside Staging', async () => {
  const failure = Object.assign(new Error('bad auth : authentication failed'), {
    name: 'MongoServerError',
    code: 8_000,
    codeName: 'AtlasError',
  });
  const { diagnostics, start } = createHarness({
    dbConnectError: failure,
    nodeEnv: 'production',
    appEnv: 'production',
    mongoStartupRejectionDiagnosticsEnabled: true,
  });

  await assert.rejects(start(), (error) => error === failure);
  assert.equal(diagnostics[0].category, 'UNKNOWN');
  assert.equal(Object.hasOwn(diagnostics[0], 'mongoRejection'), false);
});
