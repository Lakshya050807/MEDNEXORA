import test from 'node:test';
import assert from 'node:assert/strict';
import { createPolicySnapshot, hasVerifiedMockAccess, validPolicySnapshot, verifyComboComposition } from '../src/services/purchasePolicy.js';
import Order from '../src/models/Order.js';

function fixture() {
  const exam = 'exam';
  const subjects = ['physics', 'chemistry', 'biology'].map((slug) => ({ _id: slug, slug, exam, publicationStatus: 'published' }));
  const resources = subjects.map((subject) => ({ _id: `product-${subject.slug}`, subject: subject._id, exam, resourceType: 'practice-paper', publicationStatus: 'published', bundleItems: [] }));
  const mock = { _id: 'mock', exam, resourceType: 'mock-test', publicationStatus: 'published', bundleItems: [] };
  const combo = { _id: 'combo', exam, resourceType: 'bundle', bundleKind: 'complete-combo', publicationStatus: 'published', bundleItems: [...resources.map((item) => item._id), mock._id] };
  const products = [...resources, mock, combo];
  const banks = subjects.map((subject, index) => ({ _id: `bank-${subject.slug}`, product: resources[index]._id, subject: subject._id, exam, publicationStatus: 'published', questions: [{ prompt: 'Synthetic test prompt', options: ['A', 'B', 'C', 'D'], correctAnswerIndex: 0 }] }));
  const models = {
    ProductModel: { find: (filter) => products.filter((item) => (!filter._id || filter._id.$in.includes(item._id)) && (!filter.exam || item.exam === filter.exam) && (!filter.resourceType || item.resourceType === filter.resourceType) && (!filter.bundleKind || item.bundleKind === filter.bundleKind) && item.publicationStatus === filter.publicationStatus) },
    SubjectModel: { find: (filter) => subjects.filter((item) => filter._id.$in.includes(item._id) && item.exam === filter.exam && item.publicationStatus === filter.publicationStatus) },
    QuestionBankModel: { find: (filter) => banks.filter((item) => filter.product.$in.includes(item.product) && item.exam === filter.exam && item.publicationStatus === filter.publicationStatus) },
  };
  return { subjects, resources, mock, combo, products, banks, models };
}

test('Complete Combo requires its own published, correctly mapped banks for all three subjects', async () => {
  for (const missing of ['physics', 'chemistry', 'biology']) {
    const f = fixture();
    f.combo.bundleItems = f.combo.bundleItems.filter((item) => item !== `product-${missing}`);
    await assert.rejects(verifyComboComposition(f.combo, f.models), { status: 409 });
  }
  for (const mutate of [
    (f) => { f.banks[0].publicationStatus = 'draft'; },
    (f) => { f.banks[0].questions = []; },
    (f) => { f.banks[0].questions[0].correctAnswerIndex = 9; },
    (f) => { f.banks[0].subject = 'biology'; },
    (f) => { f.resources[0].exam = 'other-exam'; },
    (f) => { f.resources[0].publicationStatus = 'draft'; },
    (f) => { f.combo.bundleItems.push(f.resources[0]._id); },
    (f) => { f.resources[0].resourceType = 'bundle'; },
    (f) => { f.products.push({ ...f.combo, _id: 'second-combo' }); },
  ]) {
    const f = fixture();
    mutate(f);
    await assert.rejects(verifyComboComposition(f.combo, f.models), { status: 409 });
  }
  const f = fixture();
  assert.equal((await verifyComboComposition(f.combo, f.models)).evidence.length, 3);
  f.combo.bundleItems = ['other-bundle', f.mock._id];
  f.products.push({ _id: 'other-bundle', exam: 'exam', resourceType: 'bundle', bundleItems: f.resources.map((item) => item._id), publicationStatus: 'published' });
  await assert.rejects(verifyComboComposition(f.combo, f.models), { status: 409 });
});

test('policy is bound to the order and malformed, legacy or free access fails closed', async () => {
  const f = fixture();
  const combo = await verifyComboComposition(f.combo, f.models);
  const policy = createPolicySnapshot(['combo'], new Map(f.products.map((item) => [item._id, item])), [combo]);
  const order = { _id: 'order', status: 'paid', paymentVerifiedAt: new Date(), items: [{ product: 'combo' }], entitledProductIds: f.products.map((item) => item._id), purchasePolicy: policy };
  const access = { order: 'order', status: 'active', source: 'purchase' };
  assert.equal(validPolicySnapshot(policy, order), true);
  assert.equal(hasVerifiedMockAccess(access, order, 'mock'), true);
  assert.equal(hasVerifiedMockAccess({ ...access, source: 'free' }, order, 'mock'), false);
  assert.equal(hasVerifiedMockAccess(access, { ...order, status: 'refunded' }, 'mock'), false);
  assert.equal(hasVerifiedMockAccess(access, { ...order, purchasePolicy: null }, 'mock'), false);
  assert.equal(validPolicySnapshot({ ...policy, version: 99 }, order), false);
  assert.equal(validPolicySnapshot(policy, { ...order, items: [{ product: 'mock' }] }), false);
  assert.equal(validPolicySnapshot({ ...policy, combos: [] }, order), false);
  assert.equal(validPolicySnapshot({ ...policy, combos: [{ ...combo, evidence: combo.evidence.slice(1) }] }, order), false);
  assert.equal(validPolicySnapshot({ ...policy, combos: [{ ...combo, evidence: [null] }] }, order), false);
  assert.equal(validPolicySnapshot(policy, { ...order, items: [null] }), false);
});

test('persisted purchase policies reject nested document and query changes without a database', async () => {
  const order = Order.hydrate({ _id: '507f1f77bcf86cd799439201', purchasePolicy: { version: 1 } });
  order.purchasePolicy.version = 2;
  order.markModified('purchasePolicy');
  await assert.rejects(Order.schema.s.hooks.execPre('save', order, []), /immutable/u);
  const guard = Order.schema.s.hooks._pres.get('updateOne').find((hook) => hook.fn.name === 'protectPolicyUpdates').fn;
  for (const update of [
    { $set: { purchasePolicy: { version: 2 } } },
    { $unset: { 'purchasePolicy.version': 1 } },
    { $rename: { other: 'purchasePolicy.version' } },
    [{ $set: { 'purchasePolicy.version': 2 } }],
  ]) {
    assert.throws(() => guard.call(Order.updateOne({}, update, { updatePipeline: true })), /immutable/u);
  }
  assert.doesNotThrow(() => guard.call(Order.updateOne({}, { $set: { status: 'paid' } })));
  const bulkGuard = Order.schema.s.hooks._pres.get('bulkWrite').find((hook) => hook.fn.name === 'rejectBulkOrderWrites').fn;
  assert.throws(() => bulkGuard.call(Order), /not permitted/u);
});
