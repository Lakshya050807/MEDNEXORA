import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ProductCard from '../../src/components/ProductCard.jsx';
import ProductDetailPage from '../../src/pages/ProductDetailPage.jsx';
import { useCart } from '../../src/context/CartContext.jsx';
import { LaunchStatusProvider } from '../../src/context/LaunchStatusContext.jsx';
import { catalogApi } from '../../src/services/catalogApi.js';
import { launchApi } from '../../src/services/launchApi.js';

vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: vi.fn() }));
vi.mock('../../src/services/catalogApi.js', () => ({ catalogApi: { getProduct: vi.fn(), listProducts: vi.fn() } }));
vi.mock('../../src/services/launchApi.js', () => ({ launchApi: { getStatus: vi.fn() } }));
vi.mock('../../src/services/authApi.js', () => ({ AuthApiError: class AuthApiError extends Error {}, authApi: { claimFreeMaterial: vi.fn() } }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/ProductCover.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));

const paidProduct = {
  id: 'paid-resource-1',
  title: 'Published paid resource',
  description: 'Published resource details remain visible while checkout is unavailable.',
  resourceType: 'notes',
  resourceTypeLabel: 'Notes',
  categoryLabel: 'Study notes',
  currentPricePaise: 25000,
  pricePaise: 25000,
  discountPaise: 0,
  isFree: false,
  exam: { id: 'exam-1', name: 'Configured examination' },
  subject: { id: 'subject-1', name: 'Biology' },
  topics: [],
  outcomes: [],
};

const renderWithLaunchStatus = (child) => render(<LaunchStatusProvider>{child}</LaunchStatusProvider>);

describe('paid product purchase availability', () => {
  beforeEach(() => {
    useCart.mockReturnValue({ addProduct: vi.fn(() => ({ reason: 'Added to your cart.' })), hasProduct: () => false });
    catalogApi.getProduct.mockResolvedValue({ product: paidProduct });
    catalogApi.listProducts.mockResolvedValue({ items: [] });
    launchApi.getStatus.mockResolvedValue({ registrationEnabled: false, paidPurchasesEnabled: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('keeps a paid product visible but removes Add to cart while purchases are disabled', async () => {
    renderWithLaunchStatus(<ProductCard product={paidProduct} />);
    expect(await screen.findByRole('heading', { name: paidProduct.title })).toBeTruthy();
    expect(screen.getByText(/paid purchases are currently unavailable/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add to cart/i })).toBeNull();
    expect(useCart.mock.results[0].value.addProduct).not.toHaveBeenCalled();
  });

  it('offers the product-card cart action only after the server explicitly opens purchases', async () => {
    launchApi.getStatus.mockResolvedValue({ registrationEnabled: false, paidPurchasesEnabled: true });
    const addProduct = vi.fn(() => ({ added: true }));
    useCart.mockReturnValue({ addProduct, hasProduct: () => false });
    renderWithLaunchStatus(<ProductCard product={paidProduct} />);
    fireEvent.click(await screen.findByRole('button', { name: /add to cart/i }));
    expect(addProduct).toHaveBeenCalledWith(paidProduct);
  });

  it('fails closed while launch status is loading, missing, or unavailable', async () => {
    let resolveStatus;
    launchApi.getStatus.mockReturnValue(new Promise((resolve) => { resolveStatus = resolve; }));
    const { unmount } = renderWithLaunchStatus(<ProductCard product={paidProduct} />);
    expect(screen.getByText(/checking purchase availability/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add to cart/i })).toBeNull();
    unmount();

    launchApi.getStatus.mockResolvedValue({ registrationEnabled: false });
    const missingFlag = renderWithLaunchStatus(<ProductCard product={paidProduct} />);
    expect(await screen.findByText(/paid purchases are currently unavailable/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add to cart/i })).toBeNull();
    missingFlag.unmount();

    launchApi.getStatus.mockRejectedValue(new Error('network unavailable'));
    renderWithLaunchStatus(<ProductCard product={paidProduct} />);
    expect(await screen.findByText(/availability could not be verified/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add to cart/i })).toBeNull();
    resolveStatus?.({ paidPurchasesEnabled: true });
  });

  it('keeps product details visible and removes Add to Cart and Buy Now while purchases are disabled', async () => {
    renderWithLaunchStatus(<ProductDetailPage productId={paidProduct.id} />);
    expect(await screen.findByRole('heading', { name: paidProduct.title })).toBeTruthy();
    expect(screen.getAllByText(paidProduct.description)).toHaveLength(2);
    expect(screen.getAllByText(/paid purchases are currently unavailable/i)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /add to cart|buy now/i })).toBeNull();
  });

  it('shows product-detail purchase actions only after the server explicitly opens purchases', async () => {
    launchApi.getStatus.mockResolvedValue({ registrationEnabled: false, paidPurchasesEnabled: true });
    renderWithLaunchStatus(<ProductDetailPage productId={paidProduct.id} />);
    expect(await screen.findByRole('button', { name: 'Add to Cart' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Buy Now' })).toBeTruthy();
  });

  it('preserves the free-resource path with purchases disabled', async () => {
    const freeProduct = { ...paidProduct, id: 'free-resource-1', isFree: true, currentPricePaise: 0 };
    catalogApi.getProduct.mockResolvedValue({ product: freeProduct });
    const { rerender } = renderWithLaunchStatus(<ProductCard product={freeProduct} />);
    expect(await screen.findAllByText('Free')).toHaveLength(2);
    expect(screen.queryByText(/paid purchases are currently unavailable/i)).toBeNull();
    rerender(<LaunchStatusProvider><ProductDetailPage productId={freeProduct.id} /></LaunchStatusProvider>);
    expect(await screen.findByText('Free resource')).toBeTruthy();
  });
});
