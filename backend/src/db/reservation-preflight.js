export async function ensurePurchaseReservationBackfill(OrderModel) {
  const legacyActiveOrders = await OrderModel.countDocuments({
    status: { $in: ['pending', 'failed', 'paid', 'partially_refunded'] },
    $or: [
      { reservationProductIds: { $not: { $type: 'array' } } },
      { reservationProductIds: { $size: 0 } },
    ],
  });
  if (legacyActiveOrders > 0) {
    throw new Error('Payment reservation migration is required. Run `npm run payments:reservations:backfill -- --apply` before starting the API.');
  }
}
