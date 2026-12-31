import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import StudentPdfReaderPage from '../../src/pages/StudentPdfReaderPage.jsx';
import { authApi } from '../../src/services/authApi.js';

vi.mock('../../src/services/authApi.js', () => ({
  authApi: { readPrivateResource: vi.fn() },
}));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));

describe('student protected PDF reader', () => {
  let createObjectUrl;
  let revokeObjectUrl;

  beforeEach(() => {
    createObjectUrl = vi.fn(() => 'blob:protected-document');
    revokeObjectUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrl });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrl });
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('loads the protected resource by product ID and renders an in-app PDF frame', async () => {
    authApi.readPrivateResource.mockResolvedValueOnce(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    render(<StudentPdfReaderPage productId="private-product-1" />);
    const frame = await screen.findByTitle('Study material PDF');
    expect(authApi.readPrivateResource).toHaveBeenCalledWith('private-product-1', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(frame.getAttribute('src')).toBe('blob:protected-document#toolbar=0&navpanes=0');
    expect(screen.getByText(/cannot be made impossible to copy or capture/iu)).toBeTruthy();
  });

  it('shows an access error instead of a file URL and supports a retry', async () => {
    authApi.readPrivateResource.mockRejectedValueOnce(new Error('Paid access for this examination has expired.'));
    render(<StudentPdfReaderPage productId="private-product-1" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Paid access for this examination has expired.')).toBeTruthy();
    expect(screen.queryByTitle('Study material PDF')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('revokes the temporary browser object URL when the reader unmounts', async () => {
    authApi.readPrivateResource.mockResolvedValueOnce(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    const view = render(<StudentPdfReaderPage productId="private-product-1" />);
    await screen.findByTitle('Study material PDF');
    view.unmount();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:protected-document');
  });
});
