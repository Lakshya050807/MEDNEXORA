import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import OrdersPage from '../../src/pages/OrdersPage.jsx';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));
vi.mock('../../src/services/paymentApi.js', () => ({
  paymentApi: {
    listOrders: vi.fn(),
    getOrder: vi.fn(),
    reconcileOrder: vi.fn(),
  },
}));
vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: () => ({ removeProducts: vi.fn() }) }));

import { paymentApi } from '../../src/services/paymentApi.js';

describe('order history empty state', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('links to the neutral learning catalogue', async () => {
    paymentApi.listOrders.mockResolvedValueOnce({ items: [] });

    render(<OrdersPage />);

    expect(await screen.findByRole('heading', { name: 'No orders yet' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse learning resources' }).getAttribute('href')).toBe('/study-material');
  });
});
