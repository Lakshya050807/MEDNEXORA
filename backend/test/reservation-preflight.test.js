import assert from 'node:assert/strict';
import test from 'node:test';
import { ensurePurchaseReservationBackfill } from '../src/db/reservation-preflight.js';

test('reservation preflight blocks partially refunded orders missing reservation products', async () => {
  let observedFilter;
  await assert.rejects(() => ensurePurchaseReservationBackfill({
    async countDocuments(filter) {
      observedFilter = filter;
      return 1;
    },
  }), /Payment reservation migration is required/u);

  assert.deepEqual(observedFilter, {
    status: { $in: ['pending', 'failed', 'paid', 'partially_refunded'] },
    $or: [
      { reservationProductIds: { $exists: false } },
      { reservationProductIds: { $size: 0 } },
    ],
  });
});

test('reservation preflight allows startup when no active orders need reservation backfill', async () => {
  let observedFilter;
  await assert.doesNotReject(() => ensurePurchaseReservationBackfill({
    async countDocuments(filter) {
      observedFilter = filter;
      return 0;
    },
  }));

  assert.deepEqual(observedFilter.status.$in, ['pending', 'failed', 'paid', 'partially_refunded']);
});
