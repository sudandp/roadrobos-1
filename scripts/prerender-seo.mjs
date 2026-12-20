import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SEO_PAGES, SERVICE_SEO_PAGES, LOCATION_SEO_PAGES } from '../src/seo/seoPages.ts';
import { MULTILINGUAL_SEO_PAGES } from '../src/seo/i18nSeo.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, process.argv[2] || 'dist_cpanel');
const baseUrl = 'https://roadrobos.com';

const STATIC_ROUTES = [
  '/',
  '/fleet',
  '/pricing',
  '/bike-rental-pricing',
  '/deals',
  '/how-it-works',
  '/about',
  '/faq',
  '/contact',
  '/become-a-partner',
  '/press',
  '/careers',
  '/terms-of-service',
  '/privacy-policy',
  '/cancellation-policy',
];

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const localizedPages = Object.values(MULTILINGUAL_SEO_PAGES);
const allSeoEntries = [...ALL_SEO_PAGES, ...localizedPages];
const allUrls = [...STATIC_ROUTES, ...allSeoEntries.map((p) => p.path)];

// 1. Write public/sitemap.xml & outDir/sitemap.xml
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...allUrls.map((route) => {
    const loc = `${baseUrl}${route === '/' ? '/' : route}`;
    const priority = route === '/' ? '1.0' : route.startsWith('/bike-rental/') ? '0.8' : '0.9';
    return `  <url><loc>${loc}</loc><priority>${priority}</priority></url>`;
  }),
  '</urlset>',
  '',
].join('\n');

fs.writeFileSync(path.join(rootDir, 'public', 'sitemap.xml'), sitemapXml, 'utf8');
if (fs.existsSync(outDir)) {
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml, 'utf8');
}

// 2. Build-time SEO audit
const titleSet = new Set();
const descSet = new Set();
let dupTitles = 0;
let dupDescs = 0;
for (const page of allSeoEntries) {
  if (titleSet.has(page.title)) dupTitles++;
  titleSet.add(page.title);
  if (descSet.has(page.description)) dupDescs++;
  descSet.add(page.description);
}

const baseHtmlPath = path.join(outDir, 'index.html');
if (!fs.existsSync(baseHtmlPath)) {
  console.log('No build index.html found at', baseHtmlPath);
  process.exit(1);
}

const templateHtml = fs.readFileSync(baseHtmlPath, 'utf8');

// Reciprocal hreflang ONLY for equivalent multilingual home pages (/ <-> /kn <-> /hi <-> /ta)
const multilingualHreflangs = [
  `<link rel="alternate" hreflang="en" href="${baseUrl}/" />`,
  ...localizedPages.map(l => `<link rel="alternate" hreflang="${l.htmlLang}" href="${baseUrl}${l.path}" />`),
  `<link rel="alternate" hreflang="x-default" href="${baseUrl}/" />`,
].join('\n  ');

// Update homepage index.html with reciprocal hreflangs & Organization/WebSite/VideoObject schema
let homeHtml = templateHtml.replace(
  /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
  `<link rel="canonical" href="${baseUrl}/" />\n  ${multilingualHreflangs}`
);
const extraHomeSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: "RoAd RoBo's (Sebchris Mobility Pvt. Ltd.)",
      url: `${baseUrl}/`,
      logo: `${baseUrl}/logo-mark.png`,
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '+91-9844991225',
        contactType: 'customer service',
        areaServed: 'IN',
        availableLanguage: ['English', 'Kannada', 'Hindi', 'Tamil'],
      },
    },
    {
      '@type': 'WebSite',
      name: "RoAd RoBo's",
      url: `${baseUrl}/`,
    },
    {
      '@type': 'VideoObject',
      name: "RoAd RoBo's 3D Bike Assembly Preview",
      description: 'Interactive 3D electric and petrol bike assembly animation for RoAd RoBo’s Bengaluru rentals.',
      thumbnailUrl: `${baseUrl}/logo-mark.png`,
      contentUrl: `${baseUrl}/bike-assembly-loader.mp4`,
      uploadDate: '2026-12-20',
    },
  ],
});
homeHtml = homeHtml.replace('</head>', `  <script type="application/ld+json">${extraHomeSchema}</script>\n</head>`);
fs.writeFileSync(baseHtmlPath, homeHtml, 'utf8');

// 3. Pre-render 404.html with noindex
let notFoundHtml = templateHtml
  .replace(/<title>[\s\S]*?<\/title>/i, `<title>Page Not Found | RoAd RoBo's</title>`)
  .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="noindex, nofollow" />`)
  .replace(
    '<div id="root"></div>',
    `<div id="root"><main style="max-width:720px;margin:64px auto;padding:24px;font-family:sans-serif"><h1>404 — Page Not Found</h1><p>The page you requested could not be found. Return to <a href="/">RoAd RoBo's Home</a> or browse our <a href="/fleet">Bengaluru Bike Fleet</a>.</p></main></div>`
  );
fs.writeFileSync(path.join(outDir, '404.html'), notFoundHtml, 'utf8');

// 4. Pre-render static visible HTML per SEO & multilingual route
for (const page of allSeoEntries) {
  const canonical = `${baseUrl}${page.path}`;
  const isLocalized = 'htmlLang' in page;
  const htmlLang = isLocalized ? page.htmlLang : 'en';

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.title,
      description: page.description,
      url: canonical,
      inLanguage: htmlLang,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: page.h1, item: canonical },
      ],
    },
  ];

  if (page.faqs?.length) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faqs.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  if (!isLocalized && page.segment === 'guide') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: page.h1,
      description: page.description,
      author: { '@type': 'Organization', name: "RoAd RoBo's" },
      publisher: { '@type': 'Organization', name: "RoAd RoBo's", logo: { '@type': 'ImageObject', url: `${baseUrl}/logo-mark.png` } },
      mainEntityOfPage: canonical,
    });
  } else if (!isLocalized && page.areaName) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: page.h1,
      provider: { '@type': 'AutoRental', name: "RoAd RoBo's", url: `${baseUrl}/` },
      areaServed: { '@type': 'Place', name: `${page.areaName}, Bengaluru, Karnataka` },
      description: page.description,
    });
  }

  const canonicalBlock = isLocalized
    ? `<link rel="canonical" href="${esc(canonical)}" />\n  ${multilingualHreflangs}`
    : `<link rel="canonical" href="${esc(canonical)}" />`;

  const sectionsHtml = (!isLocalized && page.sections?.length)
    ? page.sections.map(s => `<article><h2>${esc(s.heading)}</h2><p>${esc(s.body)}</p></article>`).join('')
    : '';
  const faqsHtml = page.faqs?.length
    ? `<section><h2>Frequently Asked Questions</h2>${page.faqs.map(f => `<div><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join('')}</section>`
    : '';
  const linksHtml = `<nav aria-label="Related rental pages"><h2>Explore Bengaluru Rentals</h2><ul>${SERVICE_SEO_PAGES.slice(0, 6).map(s => `<li><a href="${s.path}">${esc(s.h1)}</a></li>`).join('')}${LOCATION_SEO_PAGES.slice(0, 6).map(l => `<li><a href="${l.path}">${esc(l.h1)}</a></li>`).join('')}</ul></nav>`;

  const visiblePrerenderBody = [
    `<main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;color:#1e293b">`,
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>${esc(page.h1)}</span></nav>`,
    `<h1>${esc(page.h1)}</h1>`,
    `<p>${esc(page.intro)}</p>`,
    `<ul>${page.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>`,
    sectionsHtml,
    faqsHtml,
    linksHtml,
    `</main>`,
  ].join('');

  let html = templateHtml;
  html = html.replace(/<html lang="[^"]*">/i, `<html lang="${htmlLang}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(page.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${esc(page.description)}" />`
  );
  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, canonicalBlock);
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${esc(page.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${esc(page.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${esc(canonical)}" />`
  );
  html = html.replace(
    '</head>',
    `  ${schemas.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ')}\n</head>`
  );
  html = html.replace('<div id="root"></div>', `<div id="root">${visiblePrerenderBody}</div>`);

  const targetDir = path.join(outDir, page.path.replace(/^\//, ''));
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

console.log(
  `SEO Prerender Complete: pages=${allSeoEntries.length}, sitemapUrls=${allUrls.length}, dupTitles=${dupTitles}, dupDescs=${dupDescs}`
);
