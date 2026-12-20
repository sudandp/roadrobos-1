import React, { useEffect } from 'react';
import { type Bike, type SiteContent } from '../types';
import { trackConversionEvent } from '../src/utils/analytics';
import { type SeoPageConfig, SERVICE_SEO_PAGES, LOCATION_SEO_PAGES, GUIDE_SEO_PAGES } from '../src/seo/seoPages';
import { MULTILINGUAL_SEO_PAGES, type LocalizedSeoLanding } from '../src/seo/i18nSeo';
import { buildHubDirectionsUrl, resolveHubLocation } from '../constants';
import { LocationMarkerIcon, CheckCircleIcon, ArrowRightIcon } from './icons/Icons';
import RentalCalculators from './RentalCalculators';

interface SeoLandingPageProps {
  page: SeoPageConfig | LocalizedSeoLanding;
  bikes: Bike[];
  siteContent?: SiteContent;
  onSelectBike: (bike: Bike) => void;
  onNavigatePath: (path: string) => void;
  onGoHome: () => void;
}

const isLocalizedPage = (p: SeoPageConfig | LocalizedSeoLanding): p is LocalizedSeoLanding =>
  'locale' in p;

const SeoLandingPage: React.FC<SeoLandingPageProps> = ({
  page,
  bikes,
  siteContent,
  onSelectBike,
  onNavigatePath,
  onGoHome,
}) => {
  const localized = isLocalizedPage(page);
  const filterType = localized ? undefined : page.filterType;
  const hubName = localized ? undefined : page.hubName;
  const areaName = localized ? undefined : page.areaName;
  const badge = localized ? `${page.label.toUpperCase()} · BENGALURU` : page.badge;
  const isDelivery = localized ? false : page.isDelivery;

  const filteredBikes = bikes.filter((b) => {
    if (filterType === 'Electric') return b.type === 'Electric';
    if (filterType === 'Petrol') return b.type !== 'Electric';
    if (filterType === 'Scooter') return b.type === 'Scooter' || b.type === 'Electric';
    return true;
  });

  const displayBikes = (filteredBikes.length > 0 ? filteredBikes : bikes).slice(0, 6);

  useEffect(() => {
    trackConversionEvent('view_item_list', {
      item_list_name: page.path,
      item_count: displayBikes.length,
    }, page.path);
  }, [page.path, displayBikes.length]);
  const hubInfo = hubName ? resolveHubLocation(siteContent, hubName) : null;

  const handleDirections = () => {
    if (!hubName) return;
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    window.open(buildHubDirectionsUrl(siteContent, hubName, isIOS), '_blank', 'noopener,noreferrer');
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-12 font-sans">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Breadcrumb + Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#7C8FAC] flex items-center gap-2">
            <a href="/" onClick={(e) => { e.preventDefault(); onGoHome(); }} className="hover:text-primary">Home</a>
            <span>/</span>
            <span className="text-[#2A3547]">{page.h1}</span>
          </nav>
          <div className="flex items-center gap-1.5 text-xs">
            <a href="/" onClick={(e) => handleLink(e, '/')} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-semibold hover:border-primary">EN</a>
            {Object.values(MULTILINGUAL_SEO_PAGES).map((lang) => (
              <a
                key={lang.locale}
                href={lang.path}
                onClick={(e) => handleLink(e, lang.path)}
                className={`px-2.5 py-1 rounded-full border font-semibold ${page.path === lang.path ? 'bg-primary text-white border-primary' : 'bg-white border-slate-200 hover:border-primary'}`}
              >
                {lang.nativeLabel}
              </a>
            ))}
          </div>
        </div>

        {/* Hero Section */}
        <section className="bg-gradient-to-br from-[#06382B] via-[#04241C] to-[#021812] rounded-3xl p-8 md:p-12 text-white shadow-xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-4">
            {badge}
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight font-heading leading-tight max-w-3xl">
            {page.h1}
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
            {page.intro}
          </p>

          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl">
            {page.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2 bg-white/10 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white">
                <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="/fleet"
              onClick={(e) => handleLink(e, '/fleet')}
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-[#04241C] font-bold text-sm px-6 py-3 rounded-full transition"
            >
              {localized ? page.ctaText : 'Browse Available Bikes'} <ArrowRightIcon className="w-4 h-4" />
            </a>
            {hubName && (
              <button
                type="button"
                onClick={handleDirections}
                className="inline-flex items-center gap-2 border border-white/25 hover:bg-white/10 text-white font-bold text-sm px-6 py-3 rounded-full transition"
              >
                <LocationMarkerIcon className="w-4 h-4 text-emerald-300" />
                Directions to {hubName} Hub
              </button>
            )}
          </div>

          {hubInfo?.address && hubName && (
            <p className="mt-4 text-xs text-emerald-200/80">
              Nearest Pickup Hub ({hubName}): {hubInfo.address}
            </p>
          )}

          {isDelivery && (
            <p className="mt-4 text-[11px] text-slate-300/80">
              * RoAd RoBo&apos;s is an independent two-wheeler rental service compatible with delivery partner work and is not officially affiliated with or endorsed by Swiggy, Zomato, Zepto, or Blinkit.
            </p>
          )}
        </section>

        {/* Guide Sections (when viewing AEO/GEO comparison guides) */}
        {!localized && page.sections && page.sections.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {page.sections.map((sec) => (
              <article key={sec.heading} className="bg-white rounded-2xl border border-[#EAEFF4] p-6 shadow-sm">
                <h2 className="text-lg font-extrabold text-[#2A3547] mb-2">{sec.heading}</h2>
                <p className="text-sm text-[#5A6A85] leading-relaxed">{sec.body}</p>
              </article>
            ))}
          </section>
        )}

        {/* Fleet Grid */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2A3547]">
                Available Bikes{areaName ? ` Near ${areaName}` : ' in Bangalore'}
              </h2>
              <p className="text-xs sm:text-sm text-[#7C8FAC]">Hourly, daily, weekly &amp; monthly plans with free helmet included.</p>
            </div>
            <a href="/bike-rental-pricing" onClick={(e) => handleLink(e, '/bike-rental-pricing')} className="text-xs font-bold text-primary hover:underline">
              View Full Pricing →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayBikes.map((bike) => (
              <div key={bike.id} className="bg-white rounded-2xl border border-[#EAEFF4] p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="h-44 flex items-center justify-center bg-slate-50 rounded-xl p-4 mb-4">
                    <img
                      src={bike.images?.[0] || '/logo-mark.png'}
                      alt={`${bike.name} ${bike.type} rental bike in ${areaName || 'Bangalore'}`}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#2A3547]">{bike.name}</h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {bike.type}
                    </span>
                  </div>
                  <p className="text-xs text-[#7C8FAC] mt-1">
                    From <strong className="text-[#2A3547]">₹{bike.price.hour}/hr</strong> · ₹{bike.price.day}/day · ₹{bike.price.month}/month
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectBike(bike)}
                  className="mt-4 w-full bg-primary hover:bg-primary-dark text-white font-bold text-xs py-2.5 rounded-xl transition"
                >
                  Book Now →
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Calculators */}
        <RentalCalculators bikes={bikes} showDeliveryEstimator />

        {/* FAQs */}
        {page.faqs.length > 0 && (
          <section className="bg-white rounded-2xl border border-[#EAEFF4] p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#2A3547] mb-5">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {page.faqs.map((faq) => (
                <div key={faq.q} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                  <h3 className="text-sm font-bold text-[#2A3547]">{faq.q}</h3>
                  <p className="text-xs sm:text-sm text-[#7C8FAC] mt-1 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Internal Links for SEO Discovery */}
        <section className="bg-white rounded-2xl border border-[#EAEFF4] p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-base font-extrabold text-[#2A3547] mb-3">Explore Rental Categories in Bangalore</h2>
            <div className="flex flex-wrap gap-2">
              {SERVICE_SEO_PAGES.map((s) => (
                <a
                  key={s.path}
                  href={s.path}
                  onClick={(e) => handleLink(e, s.path)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    s.path === page.path
                      ? 'bg-primary text-white border-primary'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary hover:text-primary'
                  }`}
                >
                  {s.h1.replace(' in Bangalore', '')}
                </a>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-base font-extrabold text-[#2A3547] mb-3">AEO Guides &amp; Cost Comparisons</h2>
            <div className="flex flex-wrap gap-2">
              {GUIDE_SEO_PAGES.map((g) => (
                <a
                  key={g.path}
                  href={g.path}
                  onClick={(e) => handleLink(e, g.path)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    g.path === page.path
                      ? 'bg-primary text-white border-primary'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary hover:text-primary'
                  }`}
                >
                  {g.h1.split(':')[0]}
                </a>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-base font-extrabold text-[#2A3547] mb-3">Bike Rental Across Bengaluru Areas</h2>
            <div className="flex flex-wrap gap-2">
              {LOCATION_SEO_PAGES.map((loc) => (
                <a
                  key={loc.path}
                  href={loc.path}
                  onClick={(e) => handleLink(e, loc.path)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    loc.path === page.path
                      ? 'bg-primary text-white border-primary'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary hover:text-primary'
                  }`}
                >
                  {loc.areaName}
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SeoLandingPage;
