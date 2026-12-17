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

test('protected routes and interim policy notices are marked noindex', () => {
  assert.equal(pageMetadataFor('/student/dashboard').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/admin/orders').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/courses/abc123/learn').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/about').robots, 'index, follow');
  assert.equal(pageMetadataFor('/contact').robots, 'index, follow');
  assert.equal(pageMetadataFor('/faq').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/privacy-policy').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/terms-and-conditions').robots, 'noindex, nofollow, noarchive');
  assert.equal(pageMetadataFor('/refund-cancellation-policy').robots, 'noindex, nofollow, noarchive');
  assert.match(pageMetadataFor('/about').title, /About MEDNEXORA/u);
  assert.doesNotMatch(pageMetadataFor('/faq').title, /Owner Confirmation/u);
  assert.doesNotMatch(pageMetadataFor('/privacy-policy').description, /Draft|owner confirmation/iu);
  assert.doesNotMatch(pageMetadataFor('/terms-and-conditions').description, /Draft|owner confirmation/iu);
  assert.equal(pageMetadataFor('/products-and-pricing').robots, 'index, follow');
  assert.match(pageMetadataFor('/forgot-password').description, /Password recovery is not included in the initial MEDNEXORA launch/u);
  assert.doesNotMatch(pageMetadataFor('/forgot-password').description, /reset code/u);
});

test('public catalogue metadata uses truthful academic and examination language', () => {
  assert.match(pageMetadataFor('/').title, /B\.Sc\. Nursing Learning/u);
  assert.match(pageMetadataFor('/bsc-nursing/semester-1').description, /approved content is published/u);
  assert.doesNotMatch(pageMetadataFor('/courses').description, /preparation programmes/u);
  assert.doesNotMatch(pageMetadataFor('/target-exams').title, /competitive/u);
});
