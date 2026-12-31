import { afterEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../src/services/authApi.js';

describe('protected PDF reader API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('requests the same-origin protected reader route without caching', async () => {
    const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/pdf' }),
      blob: async () => blob,
    });
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();

    await expect(authApi.readPrivateResource('product/id', { signal: controller.signal })).resolves.toBe(blob);
    expect(fetchMock).toHaveBeenCalledWith('/api/student/resources/product%2Fid/read', expect.objectContaining({
      credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
      headers: { Accept: 'application/pdf, application/json' },
    }));
  });

  it('rejects non-PDF responses and preserves safe server access errors', async () => {
    const nonPdfFetch = vi.fn().mockResolvedValue({
      ok: true, status: 200, headers: new Headers({ 'content-type': 'text/html' }),
    });
    vi.stubGlobal('fetch', nonPdfFetch);
    await expect(authApi.readPrivateResource('product')).rejects.toMatchObject({ status: 200 });

    const deniedFetch = vi.fn().mockResolvedValue({
      ok: false, status: 403, json: async () => ({ message: 'Paid access for this examination has expired.' }),
    });
    vi.stubGlobal('fetch', deniedFetch);
    await expect(authApi.readPrivateResource('product')).rejects.toMatchObject({
      status: 403, message: 'Paid access for this examination has expired.',
    });
  });
});
