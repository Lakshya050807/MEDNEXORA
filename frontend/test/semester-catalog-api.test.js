import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogApi } from '../src/services/catalogApi.js';
import { practiceApi } from '../src/services/practiceApi.js';

test('semester catalogue API is same-origin and normalizes the existing course product shape', async (t) => {
  let captured;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ subjects: [], courses: [{ id: 'course-1', product: { title: 'Course', resourceType: 'video-course', pricePaise: 30000, discountPaise: 5000 } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });

  const result = await catalogApi.getSemesterCatalog('bsc nursing', 1);
  assert.equal(captured.url, '/api/courses/semester/bsc%20nursing/1');
  assert.equal(captured.options.credentials, 'same-origin');
  assert.equal(result.courses[0].product.currentPricePaise, 25000);
  assert.equal(result.courses[0].product.isFree, false);
});

test('practice mock-test API carries semester subject filters to the backend', async (t) => {
  let captured;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });

  await practiceApi.listMockTests({ examId: 'exam-1', subjectId: 'subject-1' });
  const parsed = new URL(captured.url, 'http://local');
  assert.equal(parsed.pathname, '/api/student/practice/mock-tests');
  assert.equal(parsed.searchParams.get('examId'), 'exam-1');
  assert.equal(parsed.searchParams.get('subjectId'), 'subject-1');
  assert.equal(captured.options.credentials, 'same-origin');
});
