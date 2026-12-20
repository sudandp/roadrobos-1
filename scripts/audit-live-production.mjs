const baseUrl = 'https://roadrobos.com';

async function checkUrl(url, redirect = 'manual') {
  const res = await fetch(url, { redirect });
  const text = res.status === 200 ? await res.text() : '';
  return {
    url,
    status: res.status,
    location: res.headers.get('location') || '',
    contentType: res.headers.get('content-type') || '',
    text,
  };
}

const sitemapRes = await checkUrl(`${baseUrl}/sitemap.xml`);
if (sitemapRes.status !== 200) {
  console.error(`FAIL: sitemap.xml returned HTTP ${sitemapRes.status}`);
  process.exit(1);
}

const locs = [...sitemapRes.text.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
console.log(`Sitemap HTTP 200 | Total URLs: ${locs.length}`);

let direct200 = 0;
let canonicalOk = 0;
let h1Ok = 0;
let jsonLdOk = 0;
const titles = new Set();
const descs = new Set();
const failures = [];

for (let i = 0; i < locs.length; i += 6) {
  const batch = locs.slice(i, i + 6);
  const results = await Promise.all(batch.map(u => checkUrl(u, 'manual')));
  for (const r of results) {
    if (r.status === 200) direct200++;
    else failures.push(`${r.url} -> HTTP ${r.status} ${r.location}`);

    const canon = /<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(r.text)?.[1] || '';
    if (canon === r.url) canonicalOk++;
    else failures.push(`${r.url} -> canonical mismatch (${canon})`);

    const title = /<title>([\s\S]*?)<\/title>/i.exec(r.text)?.[1]?.trim() || '';
    if (title) titles.add(title);

    const desc = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(r.text)?.[1]?.trim() || '';
    if (desc) descs.add(desc);

    if (/<h1[\s>]/i.test(r.text)) h1Ok++;
    else failures.push(`${r.url} -> missing <h1>`);

    const lds = [...r.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    let validLd = lds.length > 0;
    for (const m of lds) {
      try { JSON.parse(m[1]); } catch { validLd = false; }
    }
    if (validLd) jsonLdOk++;
    else failures.push(`${r.url} -> invalid/missing JSON-LD`);
  }
}

const wwwCheck = await checkUrl('https://www.roadrobos.com/', 'manual');
const notFoundCheck = await checkUrl(`${baseUrl}/nonexistent-phase4-check`, 'manual');
const llmsCheck = await checkUrl(`${baseUrl}/llms.txt`, 'manual');
const robotsCheck = await checkUrl(`${baseUrl}/robots.txt`, 'manual');

console.log(JSON.stringify({
  totalSitemapUrls: locs.length,
  direct200,
  canonicalOk,
  uniqueTitles: titles.size,
  uniqueDescriptions: descs.size,
  h1Ok,
  jsonLdOk,
  wwwRedirect: { status: wwwCheck.status, location: wwwCheck.location },
  notFoundStatus: notFoundCheck.status,
  llms: { status: llmsCheck.status, contentType: llmsCheck.contentType },
  robotsStatus: robotsCheck.status,
  failures,
}, null, 2));
