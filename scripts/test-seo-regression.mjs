import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SEO_PAGES } from '../src/seo/seoPages.ts';
import { MULTILINGUAL_SEO_PAGES } from '../src/seo/i18nSeo.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, process.argv[2] || 'dist_cpanel');

const CORE_ROUTES = [
  '/', '/fleet', '/pricing', '/bike-rental-pricing', '/deals', '/how-it-works',
  '/about', '/faq', '/contact', '/become-a-partner', '/press', '/careers',
  '/terms-of-service', '/privacy-policy', '/cancellation-policy',
];
const localizedPages = Object.values(MULTILINGUAL_SEO_PAGES);
const allSeoEntries = [...ALL_SEO_PAGES, ...localizedPages];

let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
};

test('robots.txt disallows private routes consistently across wildcard and AI bots', () => {
  const robots = fs.readFileSync(path.join(outDir, 'robots.txt'), 'utf8');
  for (const p of ['/admin', '/manager', '/portal-access', '/booking', '/confirmation', '/loading', '/login', '/search']) {
    assert.ok(robots.includes(`Disallow: ${p}`), `Missing Disallow: ${p}`);
  }
  for (const bot of ['OAI-SearchBot', 'PerplexityBot', 'GPTBot', 'ClaudeBot', 'Google-Extended']) {
    assert.ok(robots.includes(`User-agent: ${bot}`), `Missing bot section: ${bot}`);
  }
  assert.ok(robots.includes('Sitemap: https://roadrobos.com/sitemap.xml'));
});

test('llms.txt exists, uses clean UTF-8, lists guides, hubs, coverage, and non-affiliation disclosure', () => {
  const llms = fs.readFileSync(path.join(outDir, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('Babusapalya') && llms.includes('Shivajinagar'));
  assert.ok(llms.includes('/guides/ev-vs-petrol-rental-bikes-bangalore'));
  assert.ok(llms.includes('do not imply official partnerships'));
});

test('.htaccess configures DirectorySlash Off, root index.html 200, /index.html->/ 301, WWW->non-WWW 301, UTF-8 llms.txt, _prerender direct 200, and genuine 404', () => {
  const ht = fs.readFileSync(path.join(outDir, '.htaccess'), 'utf8');
  assert.ok(ht.includes('DirectorySlash Off'));
  assert.ok(ht.includes('RewriteRule ^$ index.html [L]'));
  assert.ok(ht.includes('RewriteCond %{THE_REQUEST} \\s/+index\\.html[\\s?]'));
  assert.ok(ht.indexOf('RewriteRule ^$ index.html [L]') < ht.indexOf('[R=404,L]'), 'Root rule must precede 404 fallback');
  assert.ok(ht.includes('^www\\.roadrobos\\.com$'));
  assert.ok(ht.includes('text/plain; charset=UTF-8'));
  assert.ok(ht.includes('/_prerender/$1.html [L]'));
  assert.ok(ht.includes('ErrorDocument 404 /404.html'));
  assert.ok(ht.includes('[R=404,L]'));
});

test('VIEW_TITLES.home matches optimized homepage SEO title', () => {
  const routesSrc = fs.readFileSync(path.join(rootDir, 'src', 'routes.ts'), 'utf8');
  assert.ok(routesSrc.includes('home: "Bike Rental in Bangalore | EV, Petrol & Delivery Bikes"'));
});

test('404.html exists with noindex, nofollow', () => {
  const html404 = fs.readFileSync(path.join(outDir, '404.html'), 'utf8');
  assert.ok(html404.includes('noindex, nofollow'));
  assert.ok(html404.includes('404'));
});

test('sitemap.xml contains all 66 core, service, location, guide, and multilingual URLs', () => {
  const xml = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  assert.equal(locs.length, 66, `Expected 66 sitemap URLs, got ${locs.length}`);
  for (const r of CORE_ROUTES) {
    assert.ok(locs.includes(`https://roadrobos.com${r}`), `Missing core route in sitemap: ${r}`);
  }
  for (const page of allSeoEntries) {
    assert.ok(locs.includes(`https://roadrobos.com${page.path}`), `Missing SEO route in sitemap: ${page.path}`);
  }
});

test('All 66 public routes have pre-rendered visible HTML, unique titles/descriptions, matching canonicals, <=1 FAQPage, and valid JSON-LD', () => {
  const titles = new Set();
  const descs = new Set();

  const checkHtmlFile = (routePath) => {
    const filePath = routePath === '/'
      ? path.join(outDir, 'index.html')
      : path.join(outDir, '_prerender', `${routePath.replace(/^\//, '')}.html`);
    assert.ok(fs.existsSync(filePath), `Missing pre-rendered HTML: ${filePath}`);
    const html = fs.readFileSync(filePath, 'utf8');

    const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
    assert.ok(titleMatch, `Missing <title> on ${routePath}`);
    const title = titleMatch[1].trim();
    assert.ok(!titles.has(title), `Duplicate title on ${routePath}: ${title}`);
    titles.add(title);

    const descMatch = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html);
    assert.ok(descMatch, `Missing description on ${routePath}`);
    const desc = descMatch[1].trim();
    assert.ok(!descs.has(desc), `Duplicate description on ${routePath}`);
    descs.add(desc);

    assert.ok(html.includes(`<link rel="canonical" href="https://roadrobos.com${routePath}"`), `Canonical mismatch on ${routePath}`);
    assert.ok(html.includes('<main ') && /<h1[\s>]/i.test(html), `Missing visible <main>/<h1> on ${routePath}`);
    assert.ok(!html.includes('style="display:none"'), `Hidden prerender content on ${routePath}`);

    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    let faqCount = 0;
    for (const m of ldMatches) {
      const parsed = JSON.parse(m[1]);
      if (parsed['@type'] === 'FAQPage') faqCount++;
    }
    assert.ok(faqCount <= 1, `Duplicate FAQPage (${faqCount}) on ${routePath}`);
    assert.ok(!html.includes('"@type":"VideoObject"'), `Unexpected VideoObject on ${routePath}`);
  };

  for (const r of CORE_ROUTES) checkHtmlFile(r);
  for (const p of allSeoEntries) {
    checkHtmlFile(p.path);
    const html = fs.readFileSync(path.join(outDir, '_prerender', `${p.path.replace(/^\//, '')}.html`), 'utf8');
    if ('htmlLang' in p) {
      assert.ok(html.includes(`hreflang="${p.htmlLang}"`), `Missing hreflang on ${p.path}`);
    } else {
      assert.ok(!html.includes('hreflang="kn"'), `Unexpected kn hreflang on English page ${p.path}`);
    }
  }
});

test('Private routes have static noindex, nofollow HTML shells in _prerender', () => {
  for (const priv of ['/admin', '/admin-login', '/manager', '/manager-login', '/portal-access', '/booking', '/confirmation']) {
    const filePath = path.join(outDir, '_prerender', `${priv.replace(/^\//, '')}.html`);
    assert.ok(fs.existsSync(filePath), `Missing private noindex shell: ${priv}`);
    const html = fs.readFileSync(filePath, 'utf8');
    assert.ok(html.includes('noindex, nofollow'), `Missing noindex on ${priv}`);
  }
});

test('App.tsx preserves browser URL on direct SEO landing & 404 routes', () => {
  const appSrc = fs.readFileSync(path.join(rootDir, 'App.tsx'), 'utf8');
  assert.ok(!appSrc.includes('window.history.replaceState({ view: currentView }, \'\', expectedPath + keep)'));
  assert.ok(appSrc.includes('window.location.pathname + keep'));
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

test('Admin SEO Dashboard clearly states readiness scores are not Google rankings', () => {
  const panelSrc = fs.readFileSync(path.join(rootDir, 'components', 'admin', 'SeoManagementPanel.tsx'), 'utf8');
  assert.ok(panelSrc.includes('<strong>not</strong> live Google search rankings'));
  assert.ok(panelSrc.includes('rr_seo_audit_history'));
});

console.log(`\nALL ${passed} PHASE 4 SEO REGRESSION TESTS PASSED.`);
