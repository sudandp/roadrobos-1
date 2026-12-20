import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SEO_PAGES, SERVICE_SEO_PAGES, LOCATION_SEO_PAGES } from '../src/seo/seoPages.ts';
import { MULTILINGUAL_SEO_PAGES } from '../src/seo/i18nSeo.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, process.argv[2] || 'dist_cpanel');
const baseUrl = 'https://roadrobos.com';

const CORE_PAGES = [
  {
    path: '/',
    title: 'Bike Rental in Bangalore | EV, Petrol & Delivery Bikes',
    description: 'Rent EV and petrol bikes in Bangalore. Affordable daily, weekly and monthly bike rentals for Swiggy, Zomato, Blinkit, Zepto riders and everyday commuters.',
    h1: 'Rent Bikes in Bangalore — From ₹45/hour',
    intro: 'Hourly, daily, weekly & monthly EV scooter and petrol two-wheeler rentals across Bengaluru from Babusapalya and Shivajinagar hubs.',
    highlights: ['EV scooters & petrol bikes from ₹45/hour', 'Active physical hubs in Babusapalya & Shivajinagar', 'Free sanitized helmet & 24/7 roadside assistance'],
  },
  {
    path: '/fleet',
    title: "Our Bike & EV Scooter Fleet in Bangalore | RoAd RoBo's",
    description: 'Browse live electric scooters (Zelio Eeva E, Ather 450X) and petrol bikes (Activa, Jupiter, Classic 350, MT-15, BMW G 310 R) available on rent in Bengaluru.',
    h1: "RoAd RoBo's Rental Bike & EV Fleet in Bangalore",
    intro: 'Choose from inspected EV scooters, city scooters, and geared motorcycles ready for hourly, daily, weekly, and monthly bookings.',
    highlights: ['Zelio Eeva E & Ather 450X EVs', 'Honda Activa 6G & TVS Jupiter 125 scooters', 'Royal Enfield Classic 350, MT-15 & BMW G 310 R'],
  },
  {
    path: '/pricing',
    title: "Bike Rental Tariff & Pricing in Bangalore | RoAd RoBo's",
    description: 'Check hourly, daily, weekly, and monthly bike rental prices in Bangalore. Transparent EV and petrol two-wheeler rates with zero surge pricing.',
    h1: 'Bike Rental Pricing & Tariffs in Bangalore',
    intro: 'Compare hourly, 24-hour daily, 7-day weekly, and 30-day monthly rates across all EV scooters and petrol motorcycles in Bengaluru.',
    highlights: ['Hourly rates starting from ₹45/hour', 'Discounted 7-day weekly & 30-day monthly plans', 'Transparent refundable security deposits'],
  },
  {
    path: '/bike-rental-pricing',
    title: "EV & Petrol Bike Rental Rate Card Bangalore | RoAd RoBo's",
    description: 'Complete Bengaluru two-wheeler rental rate card comparing EV scooter vs petrol bike hourly, weekly, and monthly subscription costs.',
    h1: 'Bangalore Two-Wheeler Rental Rate Card',
    intro: 'Upfront tariff comparison for commuters and delivery riders looking for daily, weekly, or monthly rental bikes in Bengaluru.',
    highlights: ['Low running cost EV scooter plans', 'Petrol scooter & motorcycle rates', 'Clear deposit and extension terms'],
  },
  {
    path: '/deals',
    title: "Bike Rental Deals & Offers in Bangalore | RoAd RoBo's",
    description: 'Explore current bike rental promo codes, student passes, and long-term EV & petrol rental discounts in Bengaluru.',
    h1: 'Rental Bike Deals & Promo Offers in Bangalore',
    intro: 'Save more on weekly and monthly EV scooter and petrol two-wheeler bookings with verified seasonal promo codes.',
    highlights: ['Long-term monthly savings', 'Weekend & commuter promo offers', 'Zero hidden platform markups'],
  },
  {
    path: '/how-it-works',
    title: "How Bike Rental Works in Bangalore (3 Easy Steps) | RoAd RoBo's",
    description: 'Learn how to book an EV or petrol bike online in 3 steps: pick your hub, complete instant digital Aadhaar/PAN KYC, and ride.',
    h1: 'How Renting a Bike Works at RoAd RoBo’s',
    intro: 'Select your Bengaluru pickup hub and dates, verify your Aadhaar & PAN online, and pick up your inspected bike with a free helmet.',
    highlights: ['Step 1: Choose hub, dates & bike', 'Step 2: Instant digital KYC verification', 'Step 3: Pick up at hub with original IDs & ride'],
  },
  {
    path: '/about',
    title: "About RoAd RoBo's (Sebchris Mobility) | Bangalore Bike Rentals",
    description: 'About RoAd RoBo’s (Sebchris Mobility Pvt. Ltd.) — smart, safe, and affordable EV and petrol two-wheeler rentals across Bengaluru.',
    h1: "About RoAd RoBo's — Smart Mobility in Bengaluru",
    intro: 'Operated by Sebchris Mobility Pvt. Ltd., RoAd RoBo’s provides reliable, inspected EV scooters and petrol bikes from verified Bengaluru hubs.',
    highlights: ['25-point pre-ride vehicle inspection', 'Physical hubs in Babusapalya & Shivajinagar', '24/7 customer & roadside support'],
  },
  {
    path: '/faq',
    title: "Bike Rental FAQs in Bangalore — KYC, Deposits & Rules | RoAd RoBo's",
    description: 'Answers to common questions about renting EV and petrol bikes in Bangalore: documents, driving licence rules, deposits, and extensions.',
    h1: 'Frequently Asked Questions — Bangalore Bike Rentals',
    intro: 'Direct answers on Aadhaar/PAN KYC, driving licence exemptions for low-speed EVs, refundable deposits, and breakdown assistance.',
    highlights: ['Clear KYC & DL rules', 'Refundable deposit & extension policies', '24/7 RSA & breakdown help'],
  },
  {
    path: '/contact',
    title: "Contact RoAd RoBo's Bangalore — Support & Hub Locations",
    description: 'Contact RoAd RoBo’s Bengaluru support at +91-9844991225 or chris@roadrobos.com, or visit our Babusapalya and Shivajinagar hubs.',
    h1: "Contact RoAd RoBo's Support & Pickup Hubs",
    intro: 'Reach our Bengaluru rider desk by phone, WhatsApp, or email for bookings, fleet enquiries, or roadside assistance.',
    highlights: ['Phone & WhatsApp: +91-9844991225', 'Email: chris@roadrobos.com', 'Babusapalya & Shivajinagar Bengaluru hubs'],
  },
  {
    path: '/become-a-partner',
    title: "Attach Your Bike & Earn — Fleet Partner Program | RoAd RoBo's",
    description: 'Partner with RoAd RoBo’s in Bangalore to attach your EV or petrol two-wheelers to our managed rental fleet and earn monthly payouts.',
    h1: "Partner With RoAd RoBo's in Bangalore",
    intro: 'Attach your idle scooters or motorcycles to our inspected Bengaluru rental fleet with full KYC verification and tracking.',
    highlights: ['Verified rider KYC on every booking', 'Scheduled servicing & fleet management', 'Transparent monthly partner settlements'],
  },
  {
    path: '/press',
    title: "Press, Media & Brand Resources | RoAd RoBo's Bangalore",
    description: 'Official RoAd RoBo’s (Sebchris Mobility Pvt. Ltd.) press information, brand overview, and media contact in Bengaluru.',
    h1: "RoAd RoBo's Press & Media Center",
    intro: 'Media resources, company background, and official spokespersons for RoAd RoBo’s urban mobility operations in Bengaluru.',
    highlights: ['Sebchris Mobility Pvt. Ltd. press desk', 'EV & urban two-wheeler mobility updates', 'Media enquiries: chris@roadrobos.com'],
  },
  {
    path: '/careers',
    title: "Careers at RoAd RoBo's Bangalore — Operations & Fleet Roles",
    description: 'Explore open positions in fleet operations, hub management, and EV maintenance at RoAd RoBo’s in Bengaluru.',
    h1: "Careers at RoAd RoBo's Bengaluru",
    intro: 'Join our Bengaluru team building reliable urban EV and two-wheeler rental operations.',
    highlights: ['Hub operations & customer handover roles', 'EV & two-wheeler service technicians', 'Growth opportunities in urban mobility'],
  },
  {
    path: '/terms-of-service',
    title: "Terms of Service & Rental Agreement | RoAd RoBo's Bangalore",
    description: 'Read RoAd RoBo’s official rental terms, rider responsibilities, traffic violation policies, and security deposit rules in Bengaluru.',
    h1: "RoAd RoBo's Terms of Service & Rental Agreement",
    intro: 'Clear rental agreement terms covering eligibility, original document verification, speed/geographic limits, and safe riding.',
    highlights: ['Original Aadhaar & PAN verification at pickup', 'Helmet usage mandatory', 'Transparent damage & late-return terms'],
  },
  {
    path: '/privacy-policy',
    title: "Privacy Policy & Encrypted KYC Handling | RoAd RoBo's",
    description: 'How RoAd RoBo’s protects your personal details and encrypts Aadhaar, PAN, and Driving Licence documents with strict access controls.',
    h1: "RoAd RoBo's Privacy Policy",
    intro: 'Your KYC documents are processed on-device for auto-fill and encrypted on our server before storage, accessible only to authorized staff.',
    highlights: ['On-device OCR scanning', 'Encrypted server-side document storage', 'Strict role-based access controls'],
  },
  {
    path: '/cancellation-policy',
    title: "Cancellation & Refund Policy | RoAd RoBo's Bangalore",
    description: 'Review RoAd RoBo’s booking cancellation timelines, refund eligibility, and no-show policies for Bengaluru bike rentals.',
    h1: "RoAd RoBo's Cancellation & Refund Policy",
    intro: 'Straightforward cancellation windows and refund timelines for online and pay-at-pickup bike rental bookings.',
    highlights: ['Clear pre-pickup cancellation rules', 'Prompt refund processing for eligible bookings', 'Easy date/hub rescheduling support'],
  },
];

const PRIVATE_NOINDEX_ROUTES = [
  '/admin',
  '/admin-dashboard',
  '/admin-login',
  '/manager',
  '/manager-login',
  '/portal-access',
  '/portals',
  '/service',
  '/booking',
  '/confirmation',
  '/search',
  '/bike',
  '/login',
  '/loading',
];

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const localizedPages = Object.values(MULTILINGUAL_SEO_PAGES);
const allPublicPages = [...CORE_PAGES, ...ALL_SEO_PAGES, ...localizedPages];
const allUrls = allPublicPages.map((p) => p.path);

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

// 2. Check uniqueness across all 66 public routes
const titleSet = new Set();
const descSet = new Set();
let dupTitles = 0;
let dupDescs = 0;
for (const page of allPublicPages) {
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

// Reciprocal hreflang ONLY for equivalent translated pages (/ <-> /kn <-> /hi <-> /ta)
const multilingualHreflangs = [
  `<link rel="alternate" hreflang="en" href="${baseUrl}/" />`,
  ...localizedPages.map(l => `<link rel="alternate" hreflang="${l.htmlLang}" href="${baseUrl}${l.path}" />`),
  `<link rel="alternate" hreflang="x-default" href="${baseUrl}/" />`,
].join('\n  ');

const buildVisibleBody = (page, isHome) => {
  const sectionsHtml = ('sections' in page && page.sections?.length)
    ? page.sections.map(s => `<article style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin-top:16px"><h2 style="margin:0 0 8px;font-size:18px;color:#0f172a">${esc(s.heading)}</h2><p style="margin:0;font-size:14px;line-height:1.6;color:#475569">${esc(s.body)}</p></article>`).join('')
    : '';
  const faqsHtml = ('faqs' in page && page.faqs?.length)
    ? `<section style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin-top:16px"><h2 style="margin:0 0 12px;font-size:18px;color:#0f172a">Frequently Asked Questions</h2>${page.faqs.map(f => `<div style="margin-bottom:10px"><h3 style="margin:0 0 4px;font-size:14px;color:#0f172a">${esc(f.q)}</h3><p style="margin:0;font-size:13px;color:#475569">${esc(f.a)}</p></div>`).join('')}</section>`
    : '';
  const pillStyle = 'display:inline-block;margin:4px 6px 4px 0;padding:6px 12px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;text-decoration:none;font-size:12px;font-weight:600';
  const navHtml = `<nav aria-label="Explore RoAd RoBo's" style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin-top:16px"><h2 style="margin:0 0 10px;font-size:16px;color:#0f172a">Popular Bengaluru Rental Pages</h2><div style="line-height:1.8">${SERVICE_SEO_PAGES.slice(0, 6).map(s => `<a href="${s.path}" style="${pillStyle}">${esc(s.h1)}</a>`).join('')}${LOCATION_SEO_PAGES.slice(0, 6).map(l => `<a href="${l.path}" style="${pillStyle}">${esc(l.h1)}</a>`).join('')}</div></nav>`;

  if (isHome) {
    return [
      `<main style="min-height:100vh;background:#FAF7F2;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;color:#1e293b">`,
      `<section style="min-height:78vh;display:flex;align-items:center;background:linear-gradient(135deg,rgba(6,56,43,0.82),rgba(2,24,18,0.88)),url('/hero-bikes.webp') center/cover no-repeat;color:#fff;padding:48px 24px">`,
      `<div style="max-width:1120px;margin:0 auto;width:100%">`,
      `<span style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(16,185,129,0.2);border:1px solid rgba(52,211,153,0.35);color:#a7f3d0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:14px">Electric &amp; Petrol Mobility in Bangalore</span>`,
      `<h1 style="margin:0;font-size:36px;line-height:1.15;font-weight:800;color:#fff;max-width:680px">${esc(page.h1)}</h1>`,
      `<p style="margin:14px 0 0;font-size:16px;line-height:1.6;color:#e2e8f0;max-width:620px">${esc(page.intro)}</p>`,
      `</div>`,
      `</section>`,
      `<div style="max-width:1120px;margin:24px auto;padding:0 16px">${navHtml}</div>`,
      `</main>`,
    ].join('');
  }

  return [
    `<main style="min-height:100vh;background:#FAF7F2;padding:28px 16px;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;color:#1e293b">`,
    `<div style="max-width:960px;margin:0 auto">`,
    `<div style="background:linear-gradient(135deg,#06382B,#04241C);color:#fff;border-radius:24px;padding:32px 24px;box-shadow:0 16px 40px rgba(4,36,28,0.18)">`,
    `<nav aria-label="Breadcrumb" style="font-size:12px;margin-bottom:12px;color:#a7f3d0"><a href="/" style="color:#6ee7b7;text-decoration:none">Home</a> / <span>${esc(page.h1)}</span></nav>`,
    `<h1 style="margin:0;font-size:28px;line-height:1.25;font-weight:800;color:#fff">${esc(page.h1)}</h1>`,
    `<p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:#e2e8f0">${esc(page.intro)}</p>`,
    `<ul style="margin:16px 0 0;padding-left:18px;font-size:13px;line-height:1.7;color:#a7f3d0">${(page.highlights || []).map(h => `<li>${esc(h)}</li>`).join('')}</ul>`,
    `</div>`,
    sectionsHtml,
    faqsHtml,
    navHtml,
    `</div>`,
    `</main>`,
  ].join('');
};

const prerenderDir = path.join(outDir, '_prerender');
fs.mkdirSync(prerenderDir, { recursive: true });

// 3. Pre-render all 66 public pages ( / -> index.html, others -> _prerender/<slug>.html )
for (const page of allPublicPages) {
  const isHome = page.path === '/';
  const canonical = isHome ? `${baseUrl}/` : `${baseUrl}${page.path}`;
  const isLocalized = 'htmlLang' in page;
  const isMultilingualHome = isHome || isLocalized;
  const htmlLang = isLocalized ? page.htmlLang : 'en';

  const schemas = [];
  if (isHome) {
    schemas.push({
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
      ],
    });
  } else {
    schemas.push(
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
      }
    );

    if ('faqs' in page && page.faqs?.length) {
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

    if (!isLocalized && 'segment' in page && page.segment === 'guide') {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: page.h1,
        description: page.description,
        author: { '@type': 'Organization', name: "RoAd RoBo's" },
        publisher: { '@type': 'Organization', name: "RoAd RoBo's", logo: { '@type': 'ImageObject', url: `${baseUrl}/logo-mark.png` } },
        mainEntityOfPage: canonical,
      });
    } else if (!isLocalized && 'areaName' in page && page.areaName) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: page.h1,
        provider: { '@type': 'AutoRental', name: "RoAd RoBo's", url: `${baseUrl}/` },
        areaServed: { '@type': 'Place', name: `${page.areaName}, Bengaluru, Karnataka` },
        description: page.description,
      });
    }
  }

  const canonicalBlock = isMultilingualHome
    ? `<link rel="canonical" href="${esc(canonical)}" />\n  ${multilingualHreflangs}`
    : `<link rel="canonical" href="${esc(canonical)}" />`;

  let html = templateHtml;
  if (!isHome) {
    // Strip homepage AutoRental/FAQPage JSON-LD from subpage templates so each page has only its own single FAQPage
    html = html.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');
  }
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
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${esc(page.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${esc(page.description)}" />`
  );
  html = html.replace(
    '</head>',
    `  ${schemas.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ')}\n</head>`
  );
  html = html.replace('<div id="root"></div>', `<div id="root">${buildVisibleBody(page, isHome)}</div>`);

  const targetFile = isHome
    ? baseHtmlPath
    : path.join(prerenderDir, `${page.path.replace(/^\//, '')}.html`);
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');
}

// 4. Pre-render private/auth routes with initial static noindex, nofollow
for (const privRoute of PRIVATE_NOINDEX_ROUTES) {
  const html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>RoAd RoBo's — Authorized Portal</title>`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="noindex, nofollow" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '');
  const targetFile = path.join(prerenderDir, `${privRoute.replace(/^\//, '')}.html`);
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');
}

// 5. Pre-render 404.html with noindex
const notFoundHtml = templateHtml
  .replace(/<title>[\s\S]*?<\/title>/i, `<title>Page Not Found | RoAd RoBo's</title>`)
  .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="noindex, nofollow" />`)
  .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '')
  .replace(
    '<div id="root"></div>',
    `<div id="root"><main style="max-width:720px;margin:64px auto;padding:24px;font-family:sans-serif"><h1>404 — Page Not Found</h1><p>The page you requested could not be found. Return to <a href="/">RoAd RoBo's Home</a> or browse our <a href="/fleet">Bengaluru Bike Fleet</a>.</p></main></div>`
  );
fs.writeFileSync(path.join(outDir, '404.html'), notFoundHtml, 'utf8');

console.log(
  `SEO Prerender Complete: publicPages=${allPublicPages.length}, privateNoindex=${PRIVATE_NOINDEX_ROUTES.length}, sitemapUrls=${allUrls.length}, dupTitles=${dupTitles}, dupDescs=${dupDescs}`
);
