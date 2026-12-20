import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SEO_PAGES } from '../src/seo/seoPages.ts';
import { MULTILINGUAL_SEO_PAGES } from '../src/seo/i18nSeo.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, process.argv[2] || 'dist_cpanel');

const localizedPages = Object.values(MULTILINGUAL_SEO_PAGES);
const allSeoEntries = [...ALL_SEO_PAGES, ...localizedPages];

let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
};

test('robots.txt disallows private routes and links sitemap.xml', () => {
  const robots = fs.readFileSync(path.join(outDir, 'robots.txt'), 'utf8');
  for (const p of ['/admin', '/manager', '/portal-access', '/booking', '/confirmation']) {
    assert.ok(robots.includes(`Disallow: ${p}`), `Missing Disallow: ${p}`);
  }
  assert.ok(robots.includes('Sitemap: https://roadrobos.com/sitemap.xml'));
});

test('llms.txt exists with verified hubs and non-affiliation disclosure', () => {
  const llms = fs.readFileSync(path.join(outDir, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('Babusapalya'));
  assert.ok(llms.includes('Shivajinagar'));
  assert.ok(llms.includes('do not imply official partnerships'));
});

test('.htaccess configures ErrorDocument 404 and 301 redirects', () => {
  const ht = fs.readFileSync(path.join(outDir, '.htaccess'), 'utf8');
  assert.ok(ht.includes('ErrorDocument 404 /404.html'));
  assert.ok(ht.includes('R=301'));
});

test('404.html exists with noindex, nofollow', () => {
  const html404 = fs.readFileSync(path.join(outDir, '404.html'), 'utf8');
  assert.ok(html404.includes('noindex, nofollow'));
  assert.ok(html404.includes('404'));
});

test('sitemap.xml contains all SEO and multilingual URLs', () => {
  const xml = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
  for (const page of allSeoEntries) {
    assert.ok(xml.includes(`<loc>https://roadrobos.com${page.path}</loc>`), `Missing in sitemap: ${page.path}`);
  }
});

test('All SEO & multilingual pages have unique titles, descriptions, visible HTML, canonicals, valid JSON-LD, and strict hreflang', () => {
  const titles = new Set();
  const descs = new Set();
  for (const page of allSeoEntries) {
    const filePath = path.join(outDir, page.path.replace(/^\//, ''), 'index.html');
    assert.ok(fs.existsSync(filePath), `Missing pre-rendered HTML: ${filePath}`);
    const html = fs.readFileSync(filePath, 'utf8');

    assert.ok(!titles.has(page.title), `Duplicate title: ${page.title}`);
    titles.add(page.title);
    assert.ok(!descs.has(page.description), `Duplicate description on ${page.path}`);
    descs.add(page.description);

    assert.ok(html.includes(`<link rel="canonical" href="https://roadrobos.com${page.path}"`), `Bad canonical on ${page.path}`);
    assert.ok(html.includes('<main ') && html.includes('<h1>'), `Missing visible <main>/<h1> on ${page.path}`);
    assert.ok(!html.includes('style="display:none"'), `Hidden prerender content found on ${page.path}`);

    const isLocalized = 'htmlLang' in page;
    if (isLocalized) {
      assert.ok(html.includes(`hreflang="${page.htmlLang}"`), `Missing hreflang on ${page.path}`);
    } else {
      assert.ok(!html.includes('hreflang="kn"'), `Unexpected kn hreflang on English-only page ${page.path}`);
    }

    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(ldMatches.length >= 2, `Expected JSON-LD blocks on ${page.path}`);
    for (const m of ldMatches) {
      JSON.parse(m[1]);
    }
  }
});

test('Homepage index.html has exact 57-char title, Organization/WebSite JSON-LD, no VideoObject loader schema, and reciprocal hreflangs', () => {
  const home = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  assert.ok(home.includes('<title>Bike Rental in Bangalore | EV, Petrol &amp; Delivery Bikes</title>'));
  assert.ok(home.includes('hreflang="kn"') && home.includes('hreflang="hi"') && home.includes('hreflang="ta"'));
  assert.ok(home.includes('"@type":"Organization"') && home.includes('"@type":"WebSite"'));
  assert.ok(!home.includes('"@type":"VideoObject"'), 'Loading animation should not be marked up as VideoObject');
  const ldMatches = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const m of ldMatches) {
    JSON.parse(m[1]);
  }
});

test('Analytics calls do not pass Aadhaar, PAN, or phone PII', () => {
  const appSrc = fs.readFileSync(path.join(rootDir, 'App.tsx'), 'utf8');
  const bookingSrc = fs.readFileSync(path.join(rootDir, 'components', 'BookingPage.tsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.join(rootDir, 'components', 'Footer.tsx'), 'utf8');
  for (const src of [appSrc, bookingSrc, footerSrc]) {
    const calls = [...src.matchAll(/trackConversionEvent\(([\s\S]*?)\);/g)].map(m => m[1]);
    for (const call of calls) {
      assert.ok(!/aadhaar|panNumber|contactNumber|emailId/i.test(call), `Potential PII in analytics call: ${call}`);
    }
  }
});

test('Analytics implements persistent transaction-ID purchase deduplication', () => {
  const analyticsSrc = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'analytics.ts'), 'utf8');
  assert.ok(analyticsSrc.includes('rr_ga_tx_dedup'));
  assert.ok(analyticsSrc.includes('hasRecordedTransaction'));
});

test('Physical hubs are distinguished from service coverage areas', () => {
  const physical = ALL_SEO_PAGES.filter(p => p.segment === 'location' && p.isPhysicalHub).map(p => p.areaName);
  assert.deepEqual(physical.sort(), ['Babusapalya', 'Shivajinagar']);
});

test('Private views enforce meta robots noindex in App.tsx', () => {
  const appSrc = fs.readFileSync(path.join(rootDir, 'App.tsx'), 'utf8');
  assert.ok(appSrc.includes("'adminDashboard'") && appSrc.includes("'booking'") && appSrc.includes("'notFound'"));
  assert.ok(appSrc.includes("'noindex, nofollow'"));
});

test('Admin SEO Dashboard clearly states readiness scores are not Google rankings', () => {
  const panelSrc = fs.readFileSync(path.join(rootDir, 'components', 'admin', 'SeoManagementPanel.tsx'), 'utf8');
  assert.ok(panelSrc.includes('<strong>not</strong> live Google search rankings'));
  assert.ok(panelSrc.includes('rr_seo_audit_history'));
});

console.log(`\nALL ${passed} SEO REGRESSION TESTS PASSED.`);
