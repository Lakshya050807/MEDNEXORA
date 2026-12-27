const subjectsRequired = ['biology', 'chemistry', 'physics'];
const resourceTypes = new Set(['notes', 'practice-paper', 'previous-year-paper', 'mock-test', 'video-course', 'crash-course', 'bundle']);
const id = (value) => value == null ? '' : String(value._id ?? value.id ?? value);
const sorted = (values) => [...values].sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const policyError = () => Object.assign(new Error('This Complete Combo is not configured for purchase. Contact support.'), { status: 409 });
const validQuestion = (question) => typeof question?.prompt === 'string' && question.prompt.trim()
  && Array.isArray(question.options) && question.options.length === 4
  && question.options.every((option) => typeof option === 'string' && option.trim())
  && Number.isInteger(question.correctAnswerIndex) && question.correctAnswerIndex >= 0 && question.correctAnswerIndex < 4;

async function rows(query, fields) {
  if (typeof query?.select === 'function') query = query.select(fields);
  if (typeof query?.lean === 'function') query = query.lean();
  return (await query) ?? [];
}

// A combo must contain its own published, mapped subject resources directly.
// Nested bundles cannot supply evidence for a Complete Combo.
export async function verifyComboComposition(bundle, { ProductModel, SubjectModel, QuestionBankModel }, { pendingPublication = false } = {}) {
  const bundleId = id(bundle);
  const exam = id(bundle.exam);
  const children = (bundle.bundleItems ?? []).map(id);
  if (!bundleId || !exam || bundle.resourceType !== 'bundle' || bundle.bundleKind !== 'complete-combo'
    || !children.length || new Set(children).size !== children.length || children.includes(bundleId)
    || !ProductModel || !SubjectModel || !QuestionBankModel) throw policyError();
  const designated = await rows(ProductModel.find({ exam, resourceType: 'bundle', bundleKind: 'complete-combo', publicationStatus: 'published' }), '_id');
  const others = designated.filter((entry) => id(entry) !== bundleId);
  if (others.length || (!pendingPublication && (designated.length !== 1 || id(designated[0]) !== bundleId))) throw policyError();
  const products = await rows(ProductModel.find({ _id: { $in: children }, publicationStatus: 'published' }), '_id exam subject resourceType bundleItems');
  if (products.length !== children.length || products.some((product) => id(product.exam) !== exam || product.resourceType === 'bundle'
    || !resourceTypes.has(product.resourceType) || (product.bundleItems?.length ?? 0) > 0)) throw policyError();
  const candidates = products.filter((product) => ['notes', 'practice-paper'].includes(product.resourceType) && id(product.subject));
  const subjectIds = [...new Set(candidates.map((product) => id(product.subject)))];
  const subjects = await rows(SubjectModel.find({ _id: { $in: subjectIds }, exam, publicationStatus: 'published' }), '_id slug exam');
  const banks = await rows(QuestionBankModel.find({ product: { $in: candidates.map(id) }, exam, publicationStatus: 'published' }), '_id product subject exam questions');
  const evidence = [];
  for (const slug of subjectsRequired) {
    const matches = subjects.filter((subject) => subject.slug === slug && id(subject.exam) === exam);
    if (matches.length !== 1) throw policyError();
    const subjectId = id(matches[0]);
    const valid = banks.filter((bank) => id(bank.exam) === exam && id(bank.subject) === subjectId && Array.isArray(bank.questions) && bank.questions.length > 0 && bank.questions.every(validQuestion))
      .map((bank) => ({ bank, product: candidates.find((product) => id(product) === id(bank.product) && id(product.subject) === subjectId) }))
      .filter((entry) => entry.product).sort((a, b) => id(a.bank).localeCompare(id(b.bank)));
    if (!valid.length) throw policyError();
    evidence.push({ slug, subjectId, productId: id(valid[0].product), bankId: id(valid[0].bank) });
  }
  return { bundleId, evidence };
}

export function createPolicySnapshot(rootIds, resourcesById, comboEvidence) {
  return {
    version: 1,
    roots: sorted(rootIds.map(id)),
    products: [...resourcesById.values()].map((product) => ({
      id: id(product), type: product.resourceType, exam: id(product.exam), subject: id(product.subject),
      bundleKind: product.resourceType === 'bundle' ? (product.bundleKind ?? 'standard') : 'standard',
      children: sorted((product.bundleItems ?? []).map(id)),
    })).sort((a, b) => a.id.localeCompare(b.id)),
    combos: [...comboEvidence].sort((a, b) => a.bundleId.localeCompare(b.bundleId)),
  };
}

// Stored snapshots are server-generated. Check their graph and order binding
// before relying on them for access. Malformed or unknown versions fail closed.
export function validPolicySnapshot(snapshot, order) {
  if (snapshot?.version !== 1 || !Array.isArray(snapshot.roots) || !Array.isArray(snapshot.products) || !Array.isArray(snapshot.combos)) return false;
  if (!Array.isArray(order?.items) || !Array.isArray(order?.entitledProductIds)
    || order.items.some((item) => !item?.product)) return false;
  const roots = order.items.map((item) => id(item.product));
  const entitled = order.entitledProductIds.map(id);
  if (!roots.length || new Set(roots).size !== roots.length || !same(sorted(roots), snapshot.roots)
    || new Set(entitled).size !== entitled.length) return false;
  const products = new Map();
  for (const product of snapshot.products) {
    if (!product?.id || products.has(product.id) || !resourceTypes.has(product.type) || !Array.isArray(product.children)
      || new Set(product.children).size !== product.children.length) return false;
    products.set(product.id, product);
  }
  if (!same(sorted(products.keys()), sorted(entitled))) return false;
  const combos = new Map();
  for (const combo of snapshot.combos) {
    const root = products.get(combo?.bundleId);
    if (!root || !roots.includes(root.id) || root.type !== 'bundle' || root.bundleKind !== 'complete-combo' || combos.has(root.id)
      || !Array.isArray(combo.evidence) || combo.evidence.some((entry) => !entry || typeof entry.slug !== 'string')
      || !same(sorted(combo.evidence.map((entry) => entry.slug)), subjectsRequired)) return false;
    for (const entry of combo.evidence) {
      const child = products.get(entry.productId);
      if (!entry.bankId || !entry.subjectId || !child || !root.children.includes(child.id) || child.subject !== entry.subjectId
        || child.exam !== root.exam || !['notes', 'practice-paper'].includes(child.type)) return false;
    }
    combos.set(root.id, combo);
  }
  const visited = new Set();
  for (const rootId of roots) {
    const seen = new Set();
    const pending = [rootId];
    while (pending.length) {
      const current = products.get(pending.pop());
      if (!current) return false;
      if (seen.has(current.id)) continue;
      seen.add(current.id);
      visited.add(current.id);
      if (current.type === 'mock-test' && (current.id === rootId || !combos.has(rootId))) return false;
      if (current.id !== rootId && current.type === 'bundle' && combos.has(rootId)) return false;
      pending.push(...current.children);
    }
  }
  return visited.size === products.size;
}

export function samePolicy(a, b) {
  return same(a, b);
}

export function orderPurchasePolicy(order) {
  if (order?.purchasePolicy != null) return order.purchasePolicy;
  const review = order?.legacyPurchaseReview;
  return review?.decision === 'approved' && /^[a-f\d]{24}$/iu.test(id(review.reviewer)) && review.reviewedAt instanceof Date
    && typeof review.reason === 'string' && review.reason.trim().length >= 20
    && review.reason.trim().length <= 1000 && typeof review.evidenceReference === 'string'
    && review.evidenceReference.trim().length >= 8 && review.evidenceReference.trim().length <= 500 ? review.policy : null;
}

// Cache checks only for the lifetime of one request. Historical results must
// obey the same current purchase and refund rules as an active attempt.
export function createMockAttemptAccessChecker({ MockTestModel, ProductModel, PurchasedAccessModel, OrderModel }, studentId) {
  const checks = new Map();
  return async (mockTestId) => {
    const key = id(mockTestId);
    if (!key) return false;
    if (!checks.has(key)) checks.set(key, (async () => {
      const mock = await MockTestModel.findOne({ _id: key, publicationStatus: 'published' });
      if (!mock?.product) return false;
      const product = await ProductModel.findById(mock.product);
      if (product?.publicationStatus !== 'published' || product.resourceType !== 'mock-test') return false;
      const access = await PurchasedAccessModel.findOne({ student: studentId, product: mock.product, status: 'active', source: 'purchase' });
      if (!access?.order) return false;
      const order = await OrderModel.findOne({ _id: access.order, student: studentId, status: { $in: ['paid', 'partially_refunded'] }, paymentVerifiedAt: { $ne: null } });
      return hasVerifiedMockAccess(access, order, mock.product);
    })());
    return checks.get(key);
  };
}

export function createHistoricalAttemptAccessChecker(models, studentId) {
  const { MockTestModel, QuestionBankModel, ProductModel, PurchasedAccessModel, OrderModel } = models;
  const canReadMock = createMockAttemptAccessChecker(models, studentId);
  const banks = new Map();
  async function canReadBank(bankId) {
    const key = id(bankId);
    if (!key) return false;
    if (!banks.has(key)) banks.set(key, (async () => {
      const bank = await QuestionBankModel.findOne({ _id: key, publicationStatus: 'published' });
      if (!bank) return false;
      if (!bank.product) {
        const mock = await MockTestModel.findOne({ questionBanks: key, publicationStatus: 'published' });
        return !mock || await canReadMock(mock._id);
      }
      const product = await ProductModel.findById(bank.product);
      if (product?.publicationStatus !== 'published') return false;
      if (product.resourceType === 'mock-test') {
        const mock = await MockTestModel.findOne({ product: bank.product, publicationStatus: 'published' });
        return Boolean(mock && await canReadMock(mock._id));
      }
      if (!Number.isSafeInteger(product.currentPricePaise)) return false;
      return product.currentPricePaise === 0 || Boolean(await PurchasedAccessModel.exists({ student: studentId, product: bank.product, status: 'active' }));
    })());
    return banks.get(key);
  }
  return async (attempt) => attempt.mode === 'mock' ? canReadMock(attempt.mockTest)
    : attempt.mode === 'practice' ? canReadBank(attempt.questionBank) : false;
}

export function hasVerifiedMockAccess(access, order, productId) {
  const policy = orderPurchasePolicy(order);
  return Boolean(access?.source === 'purchase' && access.status === 'active' && access.order
    && id(access.order) === id(order) && ['paid', 'partially_refunded'].includes(order?.status)
    && order.paymentVerifiedAt instanceof Date && validPolicySnapshot(policy, order)
    && policy.products.some((entry) => entry.id === id(productId) && entry.type === 'mock-test'));
}
