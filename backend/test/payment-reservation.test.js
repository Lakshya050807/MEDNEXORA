import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = randomBytes(32).toString('base64url');
process.env.APP_ORIGIN = 'http://localhost:5173';

const [{ default: Order }, {
  disableBackfillAutomaticInitialization,
  findReservationConflicts,
  formatBackfillConflictSummary,
  reservationStatusFor,
  runReservationBackfill,
}] = await Promise.all([
  import('../src/models/Order.js'),
  import('../scripts/backfill-purchase-reservations.js'),
]);

test('Order schema has a unique per-student multikey index for active reservations', () => {
  const reservationIndex = Order.schema.indexes().find(([keys, options]) => (
    keys.student === 1 && keys.reservationProductIds === 1 && options.unique === true
  ));
  assert.ok(reservationIndex, 'the database index must enforce the reservation atomically');
  assert.deepEqual(reservationIndex[1].partialFilterExpression, { reservationStatus: 'active' });
});

test('reservation migration preserves payable orders and releases only terminal unpayable orders', () => {
  assert.equal(reservationStatusFor({ status: 'pending', providerOrderId: 'order_live_1' }), 'active');
  assert.equal(reservationStatusFor({ status: 'failed', providerOrderId: 'order_live_2' }), 'active');
  assert.equal(reservationStatusFor({ status: 'paid', accessGrantedAt: null }), 'active');
  assert.equal(reservationStatusFor({ status: 'paid', accessGrantedAt: new Date() }), 'settled');
  assert.equal(reservationStatusFor({ status: 'cancelled', providerOrderId: '' }), 'released');
  assert.equal(reservationStatusFor({ status: 'failed', providerOrderId: '', providerOrderStatus: 'not-created' }), 'released');
});

test('migration detects overlapping pending student/resource reservations before applying the index', () => {
  const conflicts = findReservationConflicts([
    { orderId: 'order-a', student: 'student-a', reservationStatus: 'active', reservationProductIds: ['resource-1', 'resource-2'] },
    { orderId: 'order-b', student: 'student-a', reservationStatus: 'active', reservationProductIds: ['resource-2'] },
    { orderId: 'order-c', student: 'student-b', reservationStatus: 'active', reservationProductIds: ['resource-2'] },
    { orderId: 'order-d', student: 'student-a', reservationStatus: 'settled', reservationProductIds: ['resource-2'] },
  ]);
  assert.deepEqual(conflicts, [{
    studentId: 'student-a',
    productId: 'resource-2',
    orderIds: ['order-a', 'order-b'],
  }]);
});

test('backfill initialization disables automatic collection and index creation', () => {
  const mongooseSettings = [];
  const modelSettings = [];
  const mongooseClient = { set: (...args) => mongooseSettings.push(args) };
  const models = ['orders', 'study-materials'].map((name) => ({
    name,
    schema: { set: (key, value) => modelSettings.push([name, key, value]) },
  }));

  disableBackfillAutomaticInitialization({ mongooseClient, models });

  assert.deepEqual(mongooseSettings, [['autoCreate', false], ['autoIndex', false]]);
  assert.deepEqual(modelSettings, [
    ['orders', 'autoCreate', false],
    ['orders', 'autoIndex', false],
    ['study-materials', 'autoCreate', false],
    ['study-materials', 'autoIndex', false],
  ]);
});

test('reservation backfill dry run reads rows without issuing writes', async () => {
  const writes = [];
  const order = {
    _id: 'synthetic-order-id',
    student: 'synthetic-student-id',
    items: [{ product: 'synthetic-product-id' }],
    status: 'pending',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const query = (rows) => ({
    select() { return this; },
    async lean() { return rows; },
  });
  const OrderModel = {
    find: () => query([order]),
    bulkWrite: (...args) => writes.push(args),
  };
  const ProductModel = { find: () => query([]) };

  const result = await runReservationBackfill({ OrderModel, ProductModel, apply: false });

  assert.equal(result.total, 1);
  assert.equal(result.applied, false);
  assert.deepEqual(writes, []);
});

test('backfill conflict summary includes an aggregate count but no record identifiers', () => {
  const summary = formatBackfillConflictSummary([{
    orderIds: ['private-order-id'],
    studentId: 'private-student-id',
    productId: 'private-product-id',
  }]);

  assert.match(summary, /Found 1 overlapping/);
  assert.match(summary, /No records were changed/);
  assert.doesNotMatch(summary, /private-order-id|private-student-id|private-product-id/);
});
