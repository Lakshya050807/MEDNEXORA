import test from 'node:test';
import assert from 'node:assert/strict';
import { ensurePrimaryExamIndex } from '../src/db/ensure-primary-exam-index.js';

const correctIndex = {
  name: 'isPrimary_1',
  key: { isPrimary: 1 },
  unique: true,
  partialFilterExpression: { isPrimary: true },
};

function modelFor(indexes) {
  return { collection: {
    async indexes() { return indexes; },
    async dropIndex() { assert.fail('The startup guard must never drop an existing index.'); },
  } };
}

test('primary exam index guard accepts only the schema-declared unique partial index', async () => {
  assert.deepEqual(await ensurePrimaryExamIndex(modelFor([correctIndex])), []);
  assert.deepEqual(await ensurePrimaryExamIndex(modelFor([{
    ...correctIndex,
    partialFilterExpression: { isPrimary: { $eq: true } },
    collation: {
      locale: 'simple', caseLevel: false, caseFirst: 'off', strength: 3,
      numericOrdering: false, alternate: 'non-ignorable', maxVariable: 'punct',
      normalization: false, backwards: false, version: '57.1',
    },
  }])), []);
});

test('primary exam index guard rejects missing and extra partial-filter conditions', async () => {
  const incompatibleIndexes = [
    { ...correctIndex, partialFilterExpression: undefined },
    { ...correctIndex, partialFilterExpression: { isPrimary: true, archived: false } },
  ];
  for (const index of incompatibleIndexes) {
    await assert.rejects(ensurePrimaryExamIndex(modelFor([index])), (error) => error.code === 'PRIMARY_EXAM_INDEX_INCOMPATIBLE');
  }
});

test('primary exam index guard rejects wrong key order, direction, and uniqueness', async () => {
  const incompatibleIndexes = [
    { ...correctIndex, key: { tenant: 1, isPrimary: 1 } },
    { ...correctIndex, key: { isPrimary: -1 } },
    { ...correctIndex, unique: false },
  ];
  for (const index of incompatibleIndexes) {
    await assert.rejects(ensurePrimaryExamIndex(modelFor([index])), (error) => error.code === 'PRIMARY_EXAM_INDEX_INCOMPATIBLE');
  }
});

test('primary exam index guard rejects a correct index coexisting with an incompatible same-key index', async () => {
  await assert.rejects(ensurePrimaryExamIndex(modelFor([
    correctIndex,
    { name: 'legacy_isPrimary_1', key: { isPrimary: 1 } },
  ])), (error) => error.code === 'PRIMARY_EXAM_INDEX_INCOMPATIBLE');
});

test('primary exam index guard tolerates a missing collection and unrelated indexes without writing', async () => {
  const missingCollection = { collection: {
    async indexes() {
      const error = new Error('missing collection');
      error.code = 26;
      throw error;
    },
    async dropIndex() { assert.fail('The startup guard must not change indexes.'); },
  } };
  assert.deepEqual(await ensurePrimaryExamIndex(missingCollection), []);
  assert.deepEqual(await ensurePrimaryExamIndex(modelFor([
    { name: '_id_', key: { _id: 1 } },
    { name: 'exam_name', key: { name: 1 } },
  ])), []);
});
