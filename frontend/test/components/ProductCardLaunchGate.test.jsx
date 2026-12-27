import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ProductCard from '../../src/components/ProductCard.jsx';
import { LaunchStatusProvider } from '../../src/context/LaunchStatusContext.jsx';
import { launchApi } from '../../src/services/launchApi.js';

const cartMocks = vi.hoisted(() => ({ addProduct: vi.fn(() => ({ reason: 'Added to your cart.' })) }));

vi.mock('../../src/context/CartContext.jsx', () => ({
  useCart: () => ({ addProduct: cartMocks.addProduct, hasProduct: () => false }),
}));
vi.mock('../../src/services/launchApi.js', () => ({ launchApi: { getStatus: vi.fn() } }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/ProductCover.jsx', () => ({ default: () => <div aria-label="Study resource cover" /> }));

const paidProduct = {
  id: 'paid-biology-notes',
  title: 'Biology study notes',
  resourceTypeLabel: 'Study notes',
  isFree: false,
  currentPricePaise: 10000,
};

function renderCard(product = paidProduct) {
  return render(<LaunchStatusProvider><ProductCard product={product} /></LaunchStatusProvider>);
}

describe('paid product card launch gate', () => {
  beforeEach(() => {
    launchApi.getStatus.mockResolvedValue({ paidPurchasesEnabled: false });
    cartMocks.addProduct.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('does not add a paid product to the cart while purchases are closed', async () => {
    renderCard();

    const button = await screen.findByRole('button', { name: 'Purchases unavailable' });
    expect(button.disabled).toBe(true);
    expect(screen.getByText('Paid purchases are currently unavailable.')).toBeTruthy();
    fireEvent.click(button);
    expect(cartMocks.addProduct).not.toHaveBeenCalled();
  });

  it('enables the existing cart action only when the server explicitly opens purchases', async () => {
    launchApi.getStatus.mockResolvedValue({ paidPurchasesEnabled: true });
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'Add to cart' }));
    expect(cartMocks.addProduct).toHaveBeenCalledWith(paidProduct);
  });

  it('fails closed when purchase status is unavailable', async () => {
    launchApi.getStatus.mockRejectedValue(new Error('offline'));
    renderCard();

    expect((await screen.findByRole('button', { name: 'Purchases unavailable' })).disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toMatch(/checkout is disabled/i);
    expect(cartMocks.addProduct).not.toHaveBeenCalled();
  });

  it('keeps free resource links available while purchases are closed', async () => {
    renderCard({ ...paidProduct, id: 'free-biology-notes', isFree: true, currentPricePaise: 0 });

    expect(await screen.findByRole('link', { name: /view details/i })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
