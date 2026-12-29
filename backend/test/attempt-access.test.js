import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttemptAccessChecker } from '../src/services/attemptAccess.js';

function setup({ banks = {}, mockTests = {}, deniedProducts = [] } = {}) {
  const checks = [];
  const checker = createAttemptAccessChecker({
    loadMockTest: async (id) => mockTests[String(id)] ?? null,
    loadQuestionBank: async (id) => banks[String(id)] ?? null,
    checkProductAccess: async (productId) => {
      checks.push(String(productId));
      return { allowed: !deniedProducts.includes(String(productId)) };
    },
  });
  return { checker, checks };
}

test('legacy attempt checks every question bank entitlement', async () => {
  const { checker, checks } = setup({
    banks: {
      bankA: { _id: 'bankA', product: 'productA' },
      bankB: { _id: 'bankB', product: 'productB' },
    },
  });
  assert.equal(await checker({ questions: [{ bankId: 'bankA' }, { bankId: 'bankB' }] }, 'student'), true);
  assert.deepEqual(checks, ['productA', 'productB']);
});

test('legacy attempt is denied when any referenced paid bank is expired or inaccessible', async () => {
  const { checker } = setup({
    banks: {
      bankA: { _id: 'bankA', product: 'productA' },
      bankB: { _id: 'bankB', product: 'productB' },
    },
    deniedProducts: ['productB'],
  });
  assert.equal(await checker({ questions: [{ bankId: 'bankA' }, { bankId: 'bankB' }] }, 'student'), false);
});

test('legacy attempt with missing bank or no provenance fails closed', async () => {
  const { checker } = setup({ banks: { freeBank: { _id: 'freeBank', product: null } } });
  assert.equal(await checker({ questions: [{ bankId: 'missingBank' }] }, 'student'), false);
  assert.equal(await checker({ questions: [{ bankId: null }] }, 'student'), false);
});

test('legacy attempt linked only to a published free bank remains accessible', async () => {
  const { checker } = setup({ banks: { freeBank: { _id: 'freeBank', product: null } } });
  assert.equal(await checker({ questions: [{ bankId: 'freeBank' }] }, 'student'), true);
});

test('normal attempt parent reference remains authoritative', async () => {
  const { checker, checks } = setup({ banks: { bankA: { _id: 'bankA', product: 'productA' } } });
  assert.equal(await checker({ questionBank: 'bankA', questions: [] }, 'student'), true);
  assert.deepEqual(checks, ['productA']);
});


test('parent access cannot mask an expired or inaccessible referenced question bank', async () => {
  const { checker, checks } = setup({
    mockTests: { mockA: { _id: 'mockA', product: 'parentProduct' } },
    banks: {
      bankA: { _id: 'bankA', product: 'productA' },
      bankB: { _id: 'bankB', product: 'productB' },
    },
    deniedProducts: ['productB'],
  });
  const result = await checker({
    mockTest: 'mockA',
    questions: [{ bankId: 'bankA' }, { bankId: 'bankB' }],
  }, 'student');
  assert.equal(result, false);
  assert.deepEqual(checks, ['parentProduct', 'productA', 'productB']);
});
