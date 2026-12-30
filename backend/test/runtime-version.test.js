import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('backend runs on Node 24 and the lockfile matches its declared engine', () => {
  const manifest = readJson('../package.json');
  const lock = readJson('../package-lock.json');
  assert.equal(manifest.engines.node, '24.x');
  assert.equal(lock.packages[''].engines.node, manifest.engines.node);
  assert.equal(process.versions.node.split('.')[0], '24');
});
