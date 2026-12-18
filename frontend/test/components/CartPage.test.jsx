import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import CartPage from '../../src/pages/CartPage.jsx';
import { catalogApi } from '../../src/services/catalogApi.js';
import { paymentApi } from '../../src/services/paymentApi.js';
import { useAuth } from '../../src/context/AuthContext.jsx';
import { useCart } from '../../src/context/CartContext.jsx';

vi.mock('../../src/services/catalogApi.js', () => ({ catalogApi: { getProduct: vi.fn() } }));
vi.mock('../../src/services/paymentApi.js', () => ({ paymentApi: { createCheckout: vi.fn() } }));
vi.mock('../../src/context/AuthContext.jsx', () => ({ useAuth: vi.fn() }));
vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: vi.fn() }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/ProductCover.jsx', () => ({ default: () => <div /> }));

describe('cart checkout launch gate', () => {
  beforeEach(() => {
    catalogApi.getProduct.mockResolvedValue({ product: { id: 'product-1', title: 'Published paid resource', currentPricePaise: 100, pricePaise: 100, discountPaise: 0, isFree: false } });
    useAuth.mockReturnValue({ status: 'authenticated', user: { id: 'student-1' } });
    useCart.mockReturnValue({
      paidPurchasesEnabled: false,
      items: [{ productId: 'product-1', quantity: 1 }],
      removeProduct: vi.fn(),
      removeProducts: vi.fn(),
    });
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('keeps the cart visible but omits checkout while purchases are closed', async () => {
    render(<CartPage />);
    expect(await screen.findByText('Published paid resource')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/Paid purchases are currently unavailable/u);
    expect(screen.queryByRole('button', { name: /Continue to Razorpay/i })).toBeNull();
    expect(screen.queryByText(/Payment details are entered in Razorpay Checkout/u)).toBeNull();
    expect(paymentApi.createCheckout).not.toHaveBeenCalled();
  });
});
