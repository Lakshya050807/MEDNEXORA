import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateSeoFiles } from '../scripts/generate-seo-files.js';
import { pageMetadataFor } from '../src/utils/pageMetadata.js';

test('SEO files use the confirmed HTTPS origin and list only public pages', async () => {
  const outputDir = await mkdtemp(join(tmpdir(), 'mednexora-seo-'));
  try {
    const result = await generateSeoFiles({ publicSiteUrl: 'https://mednexora.example', outputDir });
    const sitemap = await readFile(join(outputDir, 'sitemap.xml'), 'utf8');
    const robots = await readFile(join(outputDir, 'robots.txt'), 'utf8');
    assert.equal(result.sitemapGenerated, true);
    assert.match(sitemap, /https:\/\/mednexora\.example\/bsc-nursing\/semester-1/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/study-material/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/ruhs-bsc-nursing-entrance<\/loc>/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/ruhs-bsc-nursing-entrance\/syllabus<\/loc>/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/ruhs-bsc-nursing-entrance\/syllabus\/biology/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/ruhs-bsc-nursing-entrance\/syllabus\/class-12-pcb/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/about/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/contact/u);
    assert.match(sitemap, /https:\/\/mednexora\.example\/products-and-pricing/u);
    assert.doesNotMatch(sitemap, /\/student\/dashboard|\/admin|\/orders/u);
    assert.doesNotMatch(sitemap, /\/faq|\/privacy-policy|\/terms-and-conditions|\/refund-cancellation-policy/u);
    assert.match(robots, /Sitemap: https:\/\/mednexora\.example\/sitemap\.xml/u);
    assert.match(robots, /Disallow: \/admin/u);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('SEO build omits a sitemap until the production origin is supplied', async () => {
  const outputDir = await mkdtemp(join(tmpdir(), 'mednexora-seo-'));
  try {
    const result = await generateSeoFiles({ publicSiteUrl: '', outputDir });
    assert.equal(result.sitemapGenerated, false);
    await assert.rejects(readFile(join(outputDir, 'sitemap.xml'), 'utf8'), { code: 'ENOENT' });
    assert.doesNotMatch(await readFile(join(outputDir, 'robots.txt'), 'utf8'), /Sitemap:/u);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('SEO generation rejects a non-HTTPS site origin', async () => {
  await assert.rejects(generateSeoFiles({ publicSiteUrl: 'http://mednexora.example', outputDir: tmpdir() }), /HTTPS site origin/u);
});

test('protected routes and interim policy pages are marked noindex', () => {
  assert.equal(pageMetadataFor('/student/dashboard').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/student/library/product-1/read').robots, 'noindex, nofollow, noarchive');
  assert.match(pageMetadataFor('/student/library/product-1/read').title, /Study Material Reader/u);
  assert.equal(pageMetadataFor('/admin/orders').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/courses/abc123/learn').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/about').robots, 'index, follow');
  assert.equal(pageMetadataFor('/contact').robots, 'index, follow');
  assert.equal(pageMetadataFor('/faq').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/privacy-policy').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/terms-and-conditions').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/refund-cancellation-policy').robots, 'noindex, nofollow, noarchive');
  assert.match(pageMetadataFor('/about').title, /About MEDNEXORA/u);
  assert.equal(pageMetadataFor('/products-and-pricing').robots, 'index, follow');
  assert.equal(pageMetadataFor('/bsc-nursing/semester-1').robots, 'index, follow');
  assert.equal(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus/biology').robots, 'index, follow');
  assert.equal(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb').robots, 'index, follow');
  assert.equal(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus').robots, 'index, follow');
  assert.equal(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus').title, pageMetadataFor('/ruhs-bsc-nursing-entrance').title);
  assert.match(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb').description, /free Class 12 Biology, Physics and Chemistry chapter lists/iu);
  assert.doesNotMatch(pageMetadataFor('/ruhs-bsc-nursing-entrance/syllabus/biology').description, /official RUHS syllabus/iu);
});

test('public catalogue metadata uses truthful RUHS entrance and configured-exam language', () => {
  assert.match(pageMetadataFor('/').title, /RUHS B\.Sc\. Nursing Entrance Learning/u);
  assert.doesNotMatch(pageMetadataFor('/').description, /planned|in preparation/iu);
  assert.match(pageMetadataFor('/products-and-pricing').description, /Paid purchases are currently unavailable/u);
  assert.match(pageMetadataFor('/products-and-pricing').description, /prices are pending approval/u);
  assert.match(pageMetadataFor('/bsc-nursing/semester-1').description, /Review published subjects and learning resources/u);
  assert.doesNotMatch(pageMetadataFor('/courses').description, /preparation programmes/u);
  assert.doesNotMatch(pageMetadataFor('/target-exams').title, /competitive/u);
});

test('static homepage metadata uses the current catalogue description', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /Explore free chapter-list references and the MEDNEXORA catalogue for RUHS B\.Sc\. Nursing entrance preparation\./u);
  assert.doesNotMatch(html, /planned online courses/iu);
});
