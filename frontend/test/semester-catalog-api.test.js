import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogApi } from '../src/services/catalogApi.js';

test('Semester 1 catalogue uses the existing same-origin API and normalizes returned products', async (t) => {
  let captured;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({
      subjects: [],
      courses: [{ id: 'configured-course', product: { title: 'Configured course', resourceType: 'video-course', pricePaise: 30000, discountPaise: 5000 } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  });

  const result = await catalogApi.getSemesterCatalog('bsc nursing', 1);
  assert.equal(captured.url, '/api/courses/semester/bsc%20nursing/1');
  assert.equal(captured.options.credentials, 'same-origin');
  assert.equal(result.courses[0].product.currentPricePaise, 25000);
  assert.equal(result.courses[0].product.isFree, false);
});

test('a backend without the academic catalogue route reports a 404 for the UI preparation state', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Cannot GET /api/courses/semester/bsc-nursing/1', { status: 404 }));
  await assert.rejects(catalogApi.getSemesterCatalog('bsc-nursing', 1), (error) => error.status === 404);
});
