import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { CartProvider, useCart } from '../../src/context/CartContext.jsx';
import { getLaunchStatus } from '../../src/services/launchApi.js';

vi.mock('../../src/services/launchApi.js', () => ({ getLaunchStatus: vi.fn() }));

describe('cart launch gate', () => {
  beforeEach(() => {
    window.localStorage.clear();
    getLaunchStatus.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps paid purchases closed until the API explicitly reports true', async () => {
    getLaunchStatus.mockResolvedValue({ paidPurchasesEnabled: false });
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider });
    expect(result.current.paidPurchasesEnabled).toBe(false);
    expect(result.current.addProduct({ id: 'paid-1', currentPricePaise: 100 })).toEqual({ added: false, reason: 'Paid purchases are currently unavailable.' });
    expect(result.current.items).toEqual([]);
    await waitFor(() => expect(getLaunchStatus).toHaveBeenCalledTimes(1));
  });

  it('allows a paid item into the local cart only after an explicit true response', async () => {
    getLaunchStatus.mockResolvedValue({ paidPurchasesEnabled: true });
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider });
    await waitFor(() => expect(result.current.paidPurchasesEnabled).toBe(true));
    expect(result.current.addProduct({ id: 'paid-1', currentPricePaise: 100 })).toEqual({ added: true });
    await waitFor(() => expect(result.current.items).toEqual([{ productId: 'paid-1', quantity: 1 }]));
  });

  it('remains closed when the launch status request fails', async () => {
    getLaunchStatus.mockRejectedValue(new Error('unavailable'));
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider });
    await waitFor(() => expect(getLaunchStatus).toHaveBeenCalledTimes(1));
    expect(result.current.paidPurchasesEnabled).toBe(false);
    expect(result.current.addProduct({ id: 'paid-1', currentPricePaise: 100 }).added).toBe(false);
  });
});
