import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runServerBootstrap } from '../src/server-bootstrap.js';
import { createStartupDiagnostic, STARTUP_PHASE } from '../src/startup-diagnostics.js';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entrypoint = resolve(backendRoot, 'src/server.js');
const expectedDiagnostic = '{"phase":"module_evaluation","category":"UNKNOWN"}';

test('an import-time module evaluation failure is caught and sanitized', async () => {
  const sensitiveFailure = 'mongodb+srv://student:secret@private-host/database';
  const processRef = {};
  const logged = [];
  const moduleSource = `throw new Error(${JSON.stringify(sensitiveFailure)})`;
  const moduleUrl = `data:text/javascript,${encodeURIComponent(moduleSource)}`;

  const started = await runServerBootstrap({
    loadStartup: () => import(moduleUrl),
    writeDiagnostic: (line) => logged.push(line),
    processRef,
  });

  assert.equal(started, false);
  assert.equal(processRef.exitCode, 1);
  assert.deepEqual(logged, [expectedDiagnostic]);
  assert.equal(logged[0].includes(sensitiveFailure), false);
  assert.equal(logged[0].includes('private-host'), false);
  assert.equal(logged[0].includes('secret'), false);
});

test('a diagnostic sink failure still preserves non-zero startup failure status', async () => {
  const processRef = {};
  let writes = 0;

  const started = await runServerBootstrap({
    loadStartup: async () => { throw new Error('sensitive startup failure'); },
    writeDiagnostic() {
      writes += 1;
      throw new Error('diagnostic sink failure');
    },
    processRef,
  });

  assert.equal(started, false);
  assert.equal(writes, 1);
  assert.equal(processRef.exitCode, 1);
});

test('normal bootstrap completion leaves exit status and diagnostics unchanged', async () => {
  const processRef = {};
  const logged = [];
  let loads = 0;

  const started = await runServerBootstrap({
    async loadStartup() {
      loads += 1;
    },
    writeDiagnostic: (line) => logged.push(line),
    processRef,
  });

  assert.equal(started, true);
  assert.equal(loads, 1);
  assert.deepEqual(logged, []);
  assert.equal(Object.hasOwn(processRef, 'exitCode'), false);
});

test('module-evaluation diagnostics remain UNKNOWN and cannot be classified as MongoDB errors', () => {
  const diagnostic = createStartupDiagnostic(
    STARTUP_PHASE.MODULE_EVALUATION,
    Object.assign(new Error('do not expose'), {
      code: 18,
      codeName: 'AuthenticationFailed',
    }),
  );

  assert.deepEqual(diagnostic, {
    phase: 'module_evaluation',
    category: 'UNKNOWN',
  });
});

test('the actual entrypoint reports static import validation failure once and exits non-zero', () => {
  const environment = {
    PATH: process.env.PATH ?? '',
    NODE_ENV: 'invalid-module-evaluation-test-value',
  };
  if (process.env.SystemRoot) environment.SystemRoot = process.env.SystemRoot;

  const result = spawnSync(process.execPath, [entrypoint], {
    cwd: backendRoot,
    env: environment,
    encoding: 'utf8',
    timeout: 10_000,
  });

  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.signal, null);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, `${expectedDiagnostic}\n`);
  assert.equal(result.stderr.includes('invalid-module-evaluation-test-value'), false);
  assert.equal(result.stderr.includes('NODE_ENV must'), false);
});
