import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import OrdersPage from '../../src/pages/OrdersPage.jsx';

const mocks = vi.hoisted(() => ({ getOrder: vi.fn(), listOrders: vi.fn(), reconcileOrder: vi.fn(), removeProducts: vi.fn() }));

vi.mock('../../src/services/paymentApi.js', () => ({
  paymentApi: {
    getOrder: mocks.getOrder,
    listOrders: mocks.listOrders,
    reconcileOrder: mocks.reconcileOrder,
    receiptUrl: (orderId) => `/api/payments/orders/${encodeURIComponent(orderId)}/invoice`,
  },
}));
vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: () => ({ removeProducts: mocks.removeProducts }) }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));

const order = {
  id: '507f1f77bcf86cd799439011',
  status: 'paid',
  paymentProvider: 'razorpay',
  paymentVerifiedAt: '2026-12-31T10:00:00.000Z',
  amountPaise: 20900,
  totalRefundedPaise: 0,
  items: [{ productId: '507f1f77bcf86cd799439012', title: 'Physics learning resources', quantity: 1, unitPricePaise: 20900 }],
};

describe('student payment receipt link', () => {
  beforeEach(() => {
    mocks.getOrder.mockReset();
    mocks.listOrders.mockReset();
    mocks.reconcileOrder.mockReset();
    mocks.removeProducts.mockReset();
  });

  afterEach(() => cleanup());

  it('links a verified captured Razorpay order to the authenticated PDF endpoint', async () => {
    mocks.getOrder.mockResolvedValue({ order });
    render(<OrdersPage orderId={order.id} />);

    const receiptLink = await screen.findByRole('link', { name: 'Download payment receipt (PDF)' });
    expect(receiptLink.getAttribute('href')).toBe(`/api/payments/orders/${order.id}/invoice`);
  });

  it('does not show a download link while payment is pending or unverified', async () => {
    mocks.getOrder.mockResolvedValue({ order: { ...order, status: 'pending', paymentVerifiedAt: null } });
    render(<OrdersPage orderId={order.id} />);

    expect(await screen.findByRole('heading', { name: 'Purchase summary' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Download payment receipt (PDF)' })).toBeNull();
  });

  it('shows the link for paid, partially refunded, and refunded verified Razorpay captures', async () => {
    for (const status of ['paid', 'partially_refunded', 'refunded']) {
      mocks.getOrder.mockResolvedValueOnce({ order: { ...order, status } });
      const view = render(<OrdersPage orderId={order.id} />);
      expect(await screen.findByRole('link', { name: 'Download payment receipt (PDF)' })).toBeTruthy();
      view.unmount();
    }
  });
});
