import test from 'node:test';
import assert from 'node:assert/strict';
import { ensurePrimaryExamIndex } from '../src/db/ensure-primary-exam-index.js';

test('primary exam startup check refuses a conflicting index without dropping it', async () => {
  const dropped = [];
  const model = { collection: {
    async indexes() { return [
      { name: '_id_', key: { _id: 1 } },
      { name: 'isPrimary_1', key: { isPrimary: 1 } },
      { name: 'exam_name', key: { name: 1 } },
    ]; },
    async dropIndex(name) { dropped.push(name); },
  } };
  await assert.rejects(ensurePrimaryExamIndex(model), /manual review is required/);
  assert.deepEqual(dropped, []);
});

test('primary exam startup guard rejects non-exact options without dropping the index', async () => {
  for (const options of [
    { unique: true, partialFilterExpression: { isPrimary: true, region: 'IN' } },
    { unique: true, partialFilterExpression: { isPrimary: true }, sparse: true },
    { unique: true, partialFilterExpression: { isPrimary: true }, hidden: true },
    { unique: true, partialFilterExpression: { isPrimary: true }, expireAfterSeconds: 60 },
    { unique: true, partialFilterExpression: { isPrimary: true }, collation: { locale: 'en' } },
  ]) {
    const dropped = [];
    const model = { collection: {
      async indexes() { return [{ name: 'isPrimary_1', key: { isPrimary: 1 }, ...options }]; },
      async dropIndex(name) { dropped.push(name); },
    } };
    await assert.rejects(ensurePrimaryExamIndex(model), /manual review is required/);
    assert.deepEqual(dropped, []);
  }
});

test('primary exam startup guard leaves the exact index and tolerates a new collection', async () => {
  const dropped = [];
  const correctModel = { collection: {
    async indexes() { return [{ name: 'isPrimary_1', key: { isPrimary: 1 }, unique: true, partialFilterExpression: { isPrimary: true } }]; },
    async dropIndex(name) { dropped.push(name); },
  } };
  assert.deepEqual(await ensurePrimaryExamIndex(correctModel), []);
  assert.deepEqual(dropped, []);
  const newModel = { collection: { async indexes() { const error = new Error('missing collection'); error.code = 26; throw error; } } };
  assert.deepEqual(await ensurePrimaryExamIndex(newModel), []);
});
