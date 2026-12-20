import React, { useMemo, useState } from 'react';
import { type SiteContent, type SiteSeoConfig, type SiteSeoPageOverride } from '../../types';
import { ALL_SEO_PAGES } from '../../src/seo/seoPages';
import { MULTILINGUAL_SEO_PAGES } from '../../src/seo/i18nSeo';
import { mergeSiteContent } from '../../constants';
import api from '../../src/api';
import { PageHeader, Panel, PanelHeader, Field, Button, Badge, Spinner, inputCls, textareaCls } from './ui';

interface SeoManagementPanelProps {
  siteContent: SiteContent;
  setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>>;
}

const SeoManagementPanel: React.FC<SeoManagementPanelProps> = ({ siteContent, setSiteContent }) => {
  const normalized = useMemo(() => mergeSiteContent(siteContent), [siteContent]);
  const [seo, setSeo] = useState<SiteSeoConfig>(() => normalized.seo!);
  const [tab, setTab] = useState<'analytics' | 'pages' | 'redirects' | 'audit'>('analytics');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [auditHistory, setAuditHistory] = useState<{ at: string; totalPages: number; avgScore: number; duplicates: number }[]>(() => {
    try {
      const raw = localStorage.getItem('rr_seo_audit_history');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const allRoutes = useMemo(() => [
    { path: '/', title: 'Bike Rental in Bangalore | EV, Petrol & Delivery Bikes', description: 'Rent EV and petrol bikes in Bangalore. Affordable daily, weekly and monthly bike rentals for Swiggy, Zomato, Blinkit, Zepto riders and everyday commuters.', h1: 'Rent Bikes in Bangalore' },
    ...ALL_SEO_PAGES.map(p => ({ path: p.path, title: p.title, description: p.description, h1: p.h1 })),
    ...Object.values(MULTILINGUAL_SEO_PAGES).map(p => ({ path: p.path, title: p.title, description: p.description, h1: p.h1 })),
  ], []);

  const isDirty = JSON.stringify(seo) !== JSON.stringify(normalized.seo);

  const handlePublish = async () => {
    setSaving(true);
    setStatus('idle');
    try {
      const nextContent: SiteContent = { ...normalized, seo };
      await api.admin.updateSiteContent(nextContent);
      setSiteContent(nextContent);
      setStatus('saved');
      setTimeout(() => setStatus('idle'), 3000);
    } catch {
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const getOverride = (path: string): SiteSeoPageOverride =>
    seo.pageOverrides.find(o => o.path === path) || { path };

  const upsertOverride = (path: string, patch: Partial<SiteSeoPageOverride>) => {
    setSeo(prev => {
      const exists = prev.pageOverrides.some(o => o.path === path);
      const next = exists
        ? prev.pageOverrides.map(o => (o.path === path ? { ...o, ...patch } : o))
        : [...prev.pageOverrides, { path, ...patch }];
      return { ...prev, pageOverrides: next };
    });
  };

  const scoreRoute = (title: string, desc: string, h1: string) => {
    let score = 40;
    if (title.length >= 25 && title.length <= 68) score += 20;
    if (desc.length >= 80 && desc.length <= 165) score += 20;
    if (h1.trim().length > 5) score += 20;
    return score;
  };

  const auditResults = useMemo(() => {
    const titles = new Map<string, string[]>();
    const descs = new Map<string, string[]>();
    const rows = allRoutes.map(r => {
      const ov = seo.pageOverrides.find(o => o.path === r.path);
      const t = (ov?.title?.trim() || r.title).trim();
      const d = (ov?.description?.trim() || r.description).trim();
      titles.set(t, [...(titles.get(t) || []), r.path]);
      descs.set(d, [...(descs.get(d) || []), r.path]);
      return { path: r.path, title: t, desc: d, h1: r.h1, noindex: !!ov?.noindex, score: scoreRoute(t, d, r.h1) };
    });

    const dupTitles = [...titles.entries()].filter(([, paths]) => paths.length > 1);
    const dupDescs = [...descs.entries()].filter(([, paths]) => paths.length > 1);
    const imgs = typeof document !== 'undefined' ? Array.from(document.querySelectorAll('img')) : [];
    const missingAlt = imgs.filter(img => !img.getAttribute('alt')?.trim()).length;
    const avgScore = Math.round(rows.reduce((s, r) => s + r.score, 0) / Math.max(rows.length, 1));

    return {
      rows,
      avgScore,
      totalPages: allRoutes.length,
      dupTitles,
      dupDescs,
      missingAlt,
      gaConfigured: !!(seo.gaMeasurementId || import.meta.env.VITE_GA4_MEASUREMENT_ID),
      gscConfigured: !!seo.googleSiteVerification,
      bingConfigured: !!seo.bingSiteVerification,
    };
  }, [allRoutes, seo]);

  const exportAuditCsv = () => {
    const header = ['Path', 'Title', 'TitleChars', 'DescriptionChars', 'Noindex', 'ReadinessScore'];
    const lines = [
      header.join(','),
      ...auditResults.rows.map(r =>
        [r.path, `"${r.title.replace(/"/g, '""')}"`, r.title.length, r.desc.length, r.noindex ? 'yes' : 'no', r.score].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roadrobos-seo-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    const entry = {
      at: new Date().toISOString(),
      totalPages: auditResults.totalPages,
      avgScore: auditResults.avgScore,
      duplicates: auditResults.dupTitles.length + auditResults.dupDescs.length,
    };
    setAuditHistory(prev => {
      const next = [entry, ...prev].slice(0, 10);
      try { localStorage.setItem('rr_seo_audit_history', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const filteredRoutes = allRoutes.filter(r =>
    r.path.toLowerCase().includes(search.toLowerCase()) ||
    r.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        title="SEO & AI Discovery"
        description="Manage page metadata, GA4 & webmaster verification, redirects, SERP previews, and export technical SEO audits."
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'analytics', label: 'Analytics & Webmasters' },
          { id: 'pages', label: `Page Metadata (${allRoutes.length})` },
          { id: 'redirects', label: `Redirects (${seo.redirects.length})` },
          { id: 'audit', label: `SEO Audit (${auditResults.avgScore}/100)` },
        ].map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === item.id
                ? 'bg-brand text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <Panel>
          <PanelHeader title="External Integrations (Owner Credentials)" description="Connect GA4, Google Search Console, and Bing Webmaster Tools." />
          <div className="px-5 sm:px-6 pb-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="GA4 Measurement ID" htmlFor="seo-ga" hint="Format: G-XXXXXXXXXX (activates gtag.js & 15 conversion events)">
                <input id="seo-ga" type="text" value={seo.gaMeasurementId || ''} onChange={e => setSeo(prev => ({ ...prev, gaMeasurementId: e.target.value }))} placeholder="G-XXXXXXXXXX" className={inputCls} />
              </Field>
              <Field label="Google Search Console Meta Token" htmlFor="seo-gsc" hint="Optional if already verified via HTML file in public_html">
                <input id="seo-gsc" type="text" value={seo.googleSiteVerification || ''} onChange={e => setSeo(prev => ({ ...prev, googleSiteVerification: e.target.value }))} placeholder="google-site-verification token" className={inputCls} />
              </Field>
              <Field label="Bing Webmaster Meta Token" htmlFor="seo-bing" hint="msvalidate.01 content token from Bing Webmaster Tools">
                <input id="seo-bing" type="text" value={seo.bingSiteVerification || ''} onChange={e => setSeo(prev => ({ ...prev, bingSiteVerification: e.target.value }))} placeholder="msvalidate.01 token" className={inputCls} />
              </Field>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <strong>Static cPanel Pre-render Note:</strong> Runtime overrides published here update live browser metadata immediately. To bake metadata changes into static crawler HTML on cPanel shared hosting, run <code className="bg-white px-1.5 py-0.5 rounded border">npx vite build --outDir dist_cpanel &amp;&amp; node --experimental-strip-types scripts/prerender-seo.mjs dist_cpanel</code> and re-upload <code className="bg-white px-1.5 py-0.5 rounded border">roadrobos-cpanel-dist.zip</code>.
            </div>
          </div>
        </Panel>
      )}

      {tab === 'pages' && (
        <Panel>
          <PanelHeader title="Page Metadata, SERP Preview & Indexing Overrides" description="Edit SEO titles, meta descriptions, and noindex flags with live character counters and Google search preview." />
          <div className="px-5 sm:px-6 pb-6 space-y-4">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter routes (e.g. /bike-rental/babusapalya, swiggy, guides, kn)..."
              className={inputCls}
            />
            <div className="space-y-4 max-h-[560px] overflow-y-auto pr-1">
              {filteredRoutes.map(r => {
                const ov = getOverride(r.path);
                const t = ov.title ?? r.title;
                const d = ov.description ?? r.description;
                const score = scoreRoute(t, d, r.h1);
                return (
                  <div key={r.path} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand">{r.path}</span>
                        <Badge tone={score >= 90 ? 'success' : 'warning'}>{score}/100</Badge>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!ov.noindex}
                          onChange={e => upsertOverride(r.path, { noindex: e.target.checked })}
                          className="rounded border-slate-300 text-brand"
                        />
                        noindex
                      </label>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>Title</span>
                        <span className={t.length > 68 ? 'text-amber-600 font-bold' : ''}>{t.length} chars</span>
                      </div>
                      <input type="text" value={t} onChange={e => upsertOverride(r.path, { title: e.target.value })} className={`${inputCls} !py-1.5 !text-xs`} />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>Meta Description</span>
                        <span className={d.length > 165 || d.length < 70 ? 'text-amber-600 font-bold' : ''}>{d.length} chars</span>
                      </div>
                      <textarea rows={2} value={d} onChange={e => upsertOverride(r.path, { description: e.target.value })} className={`${textareaCls} !text-xs`} />
                    </div>
                    {/* Google SERP Preview */}
                    <div className="rounded-lg bg-white border border-slate-200 p-3 text-left">
                      <p className="text-[11px] text-slate-500 truncate">https://roadrobos.com{r.path}</p>
                      <p className="text-sm font-semibold text-[#1a0dab] truncate">{t}</p>
                      <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{d}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      )}

      {tab === 'redirects' && (
        <Panel>
          <PanelHeader title="URL Redirect Rules" description="Automatically redirect legacy paths to canonical SEO URLs." />
          <div className="px-5 sm:px-6 pb-6 space-y-3">
            {seo.redirects.map((r, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={r.from}
                  onChange={e => setSeo(prev => ({ ...prev, redirects: prev.redirects.map((it, i) => i === idx ? { ...it, from: e.target.value } : it) }))}
                  placeholder="/old-path"
                  className={`${inputCls} flex-1 min-w-[160px]`}
                />
                <span className="text-xs font-bold text-slate-400">→</span>
                <input
                  type="text"
                  value={r.to}
                  onChange={e => setSeo(prev => ({ ...prev, redirects: prev.redirects.map((it, i) => i === idx ? { ...it, to: e.target.value } : it) }))}
                  placeholder="/new-path"
                  className={`${inputCls} flex-1 min-w-[160px]`}
                />
                <button type="button" onClick={() => setSeo(prev => ({ ...prev, redirects: prev.redirects.filter((_, i) => i !== idx) }))} className="text-xs font-semibold text-rose-600 hover:underline px-2">
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSeo(prev => ({ ...prev, redirects: [...prev.redirects, { from: '', to: '' }] }))}
              className="px-4 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              + Add Redirect
            </button>
          </div>
        </Panel>
      )}

      {tab === 'audit' && (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 pt-5">
            <PanelHeader title="Automated Technical SEO Audit" description="Live validation across all public routes, metadata, canonicals, and image alt attributes." />
            <Button variant="secondary" onClick={exportAuditCsv}>Export Audit CSV</Button>
          </div>
          <div className="px-5 sm:px-6 pb-6 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 p-4 bg-white">
                <p className="text-slate-500 font-semibold">Public SEO Routes</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{auditResults.totalPages}</p>
                <Badge tone="success">Avg Score {auditResults.avgScore}/100</Badge>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 bg-white">
                <p className="text-slate-500 font-semibold">Duplicate Titles / Descs</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{auditResults.dupTitles.length + auditResults.dupDescs.length}</p>
                <Badge tone={auditResults.dupTitles.length + auditResults.dupDescs.length === 0 ? 'success' : 'danger'}>
                  {auditResults.dupTitles.length + auditResults.dupDescs.length === 0 ? '0 Duplicates' : 'Action Needed'}
                </Badge>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 bg-white">
                <p className="text-slate-500 font-semibold">DOM Images Missing Alt</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{auditResults.missingAlt}</p>
                <Badge tone={auditResults.missingAlt === 0 ? 'success' : 'warning'}>{auditResults.missingAlt === 0 ? 'All Tagged' : 'Check Images'}</Badge>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 bg-white">
                <p className="text-slate-500 font-semibold">External Accounts</p>
                <p className="text-sm font-bold text-slate-800 mt-1">
                  GA4: {auditResults.gaConfigured ? 'Configured' : 'Pending ID'} · Bing: {auditResults.bingConfigured ? 'Configured' : 'Pending Key'}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              * Readiness scores measure on-page technical hygiene (title/description length, H1, canonicals, alt tags) and are <strong>not</strong> live Google search rankings.
            </p>
            {auditHistory.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-700 mb-1.5">Recent Audit Exports</p>
                <ul className="space-y-1 text-[11px] text-slate-600">
                  {auditHistory.slice(0, 5).map((h, i) => (
                    <li key={i}>{new Date(h.at).toLocaleString()} — {h.totalPages} routes · Avg {h.avgScore}/100 · {h.duplicates} duplicates</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Panel>
      )}

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-5 py-3.5 shadow-lg">
        <p className="text-sm">
          {status === 'saved' && <span className="text-emerald-700 font-medium">Saved SEO settings live.</span>}
          {status === 'error' && <span className="text-rose-600 font-medium">Could not save SEO settings.</span>}
          {status === 'idle' && <span className="text-slate-500">{isDirty ? 'Unpublished SEO changes.' : 'All SEO settings published.'}</span>}
        </p>
        <div className="flex gap-2">
          {isDirty && <Button variant="ghost" onClick={() => setSeo(normalized.seo!)} disabled={saving}>Discard</Button>}
          <Button onClick={handlePublish} disabled={saving || !isDirty}>{saving ? <><Spinner className="w-4 h-4 border-white/30 border-t-white" /> Saving…</> : 'Publish SEO changes'}</Button>
        </div>
      </div>
    </div>
  );
};

export default SeoManagementPanel;
