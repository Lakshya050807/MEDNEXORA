import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ProductCard from '../../src/components/ProductCard.jsx';
import { useCart } from '../../src/context/CartContext.jsx';

vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: vi.fn() }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/ProductCover.jsx', () => ({ default: () => <div /> }));

describe('paid product card controls', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('shows an unavailable status instead of add-to-cart while paid purchases are closed', () => {
    useCart.mockReturnValue({ paidPurchasesEnabled: false, addProduct: vi.fn(), hasProduct: vi.fn(() => false) });
    render(<ProductCard product={{ id: 'product-1', title: 'Published resource', isFree: false, currentPricePaise: 100 }} />);
    expect(screen.getByText('Purchases unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add to cart/i })).toBeNull();
    expect(screen.getByRole('link', { name: /view details/i })).toBeTruthy();
  });

  it('shows add-to-cart only when the launch endpoint explicitly opens purchases', () => {
    useCart.mockReturnValue({ paidPurchasesEnabled: true, addProduct: vi.fn(), hasProduct: vi.fn(() => false) });
    render(<ProductCard product={{ id: 'product-1', title: 'Published resource', isFree: false, currentPricePaise: 100 }} />);
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeTruthy();
  });
});
