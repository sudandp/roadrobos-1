import React from 'react';
import { FacebookIcon, InstagramIcon, YoutubeIcon, PhoneIcon, MailIcon, LocationMarkerIcon, ArrowRightIcon, ArrowUpIcon } from './icons/Icons';
import { COMPANY_INFO, type SiteContent } from '../types';
import { initialSiteContent } from '../constants';
import { trackConversionEvent } from '../src/utils/analytics';

interface FooterProps {
    onGoToAbout: () => void;
    onGoToTariff: () => void;
    onGoToHowItWorks: () => void;
    onGoToFAQ: () => void;
    onGoToTerms: () => void;
    onGoToPrivacyPolicy: () => void;
    onGoToCancellationPolicy: () => void;
    onGoToContact: () => void;
    onGoToPress: () => void;
    onGoToCareers: () => void;
    onGoToFleet: () => void;
    onGoToLogin?: () => void;
    onGoToManagerLogin?: () => void;
    contactEmail: string;
    contactPhone: string;
    /** Names of pickup hubs currently in service */
    pickupHubs?: string[];
    siteContent?: SiteContent;
}

// Shared styles: high-contrast text on the dark green, visible keyboard focus
const linkClass =
    'text-slate-200 hover:text-emerald-300 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04241C]';
const headingClass = 'text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300 mb-5';
const socialClass =
    'w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-emerald-500 hover:border-emerald-400 hover:-translate-y-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.4 9.4 0 0 1 2.77 6.7c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.32 11.32 0 0 0 12.04.63C5.76.63.65 5.74.65 12.02c0 2.01.52 3.96 1.52 5.69L.55 23.6l6.04-1.58a11.36 11.36 0 0 0 5.44 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.05z" />
    </svg>
);

const Footer: React.FC<FooterProps> = ({
    onGoToAbout, onGoToTariff, onGoToHowItWorks, onGoToFAQ, onGoToTerms, onGoToPrivacyPolicy,
    onGoToCancellationPolicy, onGoToContact, onGoToPress, onGoToCareers, onGoToFleet,
    onGoToLogin, onGoToManagerLogin, contactEmail, contactPhone, pickupHubs = [], siteContent
}) => {
    const footerConfig = siteContent?.footer || initialSiteContent.footer;
    const socialConfig = siteContent?.social || initialSiteContent.social;

    const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, callback?: () => void) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        callback?.();
    };

    const phoneDigits = contactPhone.replace(/[^\d]/g, '');
    const defaultWhatsappUrl = `https://wa.me/${phoneDigits}`;
    const whatsappUrl = socialConfig.whatsapp.url?.trim() || defaultWhatsappUrl;
    const address = (footerConfig.address || COMPANY_INFO.address).replace(/\s*\n\s*/g, ' ').replace(/,(?=\S)/g, ', ');
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

    const riderActionMap: Record<string, { href: string; action: () => void }> = {
        'how-it-works': { href: '/how-it-works', action: onGoToHowItWorks },
        fleet: { href: '/fleet', action: onGoToFleet },
        tariff: { href: '/pricing', action: onGoToTariff },
        faq: { href: '/faq', action: onGoToFAQ },
        terms: { href: '/terms-of-service', action: onGoToTerms },
    };

    const companyActionMap: Record<string, { href: string; action: () => void }> = {
        about: { href: '/about', action: onGoToAbout },
        press: { href: '/press', action: onGoToPress },
        careers: { href: '/careers', action: onGoToCareers },
        contact: { href: '/contact', action: onGoToContact },
    };

    const legalActionMap: Record<string, { href: string; action: () => void }> = {
        terms: { href: '/terms-of-service', action: onGoToTerms },
        privacy: { href: '/privacy-policy', action: onGoToPrivacyPolicy },
        cancellation: { href: '/cancellation-policy', action: onGoToCancellationPolicy },
    };

    const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    return (
        <footer className="bg-[#04241C] text-slate-300 relative overflow-hidden" aria-labelledby="footer-heading">
            <h2 id="footer-heading" className="sr-only">Footer</h2>

            {/* Ambient glow */}
            <div className="absolute -top-24 left-1/4 w-[28rem] h-[28rem] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-400/5 rounded-full blur-3xl pointer-events-none" />

            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                {/* CTA band */}
                <div className="py-10 md:py-12 border-b border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div>
                        <p className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">{footerConfig.ctaTitle}</p>
                        <p className="mt-1.5 text-sm text-slate-300">
                            {footerConfig.ctaSubtitle || `Book an electric scooter in under 2 minutes — pick up from ${pickupHubs.length === 0 || pickupHubs.length > 3
                                ? `our ${pickupHubs.length > 3 ? pickupHubs.length + ' ' : ''}Bangalore hubs`
                                : pickupHubs.length === 1 ? pickupHubs[0]
                                : `${pickupHubs.slice(0, -1).join(', ')} or ${pickupHubs[pickupHubs.length - 1]}`}.`}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <a
                            href="/fleet"
                            onClick={(e) => handleLink(e, onGoToFleet)}
                            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-[#04241C] font-bold text-sm px-6 py-3 rounded-full shadow-lg shadow-emerald-900/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#04241C]"
                        >
                            {footerConfig.ctaButtonLabel} <ArrowRightIcon className="h-4 w-4" />
                        </a>
                        {socialConfig.whatsapp.enabled && (
                        <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackConversionEvent('whatsapp_click', { location: 'footer_cta' })}
                            className="inline-flex items-center gap-2 border border-white/25 hover:border-emerald-400 hover:bg-white/5 text-white font-bold text-sm px-6 py-3 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                        >
                            <WhatsAppIcon className="h-4 w-4" /> Chat on WhatsApp
                        </a>
                        )}
                    </div>
                </div>

                {/* Main grid */}
                <div className="py-14 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-x-8 gap-y-12">
                    {/* Brand */}
                    <div className="col-span-2 md:col-span-4 lg:col-span-4 space-y-5">
                        <div className="flex items-center gap-3">
                            <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-md ring-1 ring-white/10 p-1.5">
                                <img src="/logo-mark.png" alt="RoAd RoBo's logo" width={48} height={48} loading="lazy" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <span className="text-xl font-extrabold text-white tracking-tight block leading-tight">
                                    RoAd <span className="text-emerald-400">RoBo's</span>
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                                    {footerConfig.brandTagline}
                                </span>
                            </div>
                        </div>

                        <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
                            {footerConfig.description}
                        </p>

                        <div className="flex gap-3 pt-1">
                            {socialConfig.facebook.enabled && (
                                <a href={socialConfig.facebook.url || '#'} target={socialConfig.facebook.url ? '_blank' : undefined} rel={socialConfig.facebook.url ? 'noopener noreferrer' : undefined} aria-label="RoAd RoBo's on Facebook" className={socialClass}><FacebookIcon className="h-4 w-4" /></a>
                            )}
                            {socialConfig.instagram.enabled && (
                                <a href={socialConfig.instagram.url || '#'} target={socialConfig.instagram.url ? '_blank' : undefined} rel={socialConfig.instagram.url ? 'noopener noreferrer' : undefined} aria-label="RoAd RoBo's on Instagram" className={socialClass}><InstagramIcon className="h-4 w-4" /></a>
                            )}
                            {socialConfig.youtube.enabled && (
                                <a href={socialConfig.youtube.url || '#'} target={socialConfig.youtube.url ? '_blank' : undefined} rel={socialConfig.youtube.url ? 'noopener noreferrer' : undefined} aria-label="RoAd RoBo's on YouTube" className={socialClass}><YoutubeIcon className="h-4 w-4" /></a>
                            )}
                            {socialConfig.whatsapp.enabled && (
                                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Chat with RoAd RoBo's on WhatsApp" className={socialClass}><WhatsAppIcon className="h-4 w-4" /></a>
                            )}
                        </div>
                    </div>

                    {/* For Riders */}
                    <nav className="lg:col-span-2" aria-label="For riders">
                        <h3 className={headingClass}>For Riders</h3>
                        <ul className="space-y-3 text-sm">
                            {footerConfig.riderLinks.filter(l => l.visible).map(link => {
                                const target = riderActionMap[link.id];
                                if (!target) return null;
                                return (
                                    <li key={link.id}>
                                        <a href={target.href} onClick={(e) => handleLink(e, target.action)} className={linkClass}>
                                            {link.label}
                                        </a>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    {/* Company */}
                    <nav className="lg:col-span-2" aria-label="Company">
                        <h3 className={headingClass}>Company</h3>
                        <ul className="space-y-3 text-sm">
                            {footerConfig.companyLinks.filter(l => l.visible).map(link => {
                                const target = companyActionMap[link.id];
                                if (!target) return null;
                                return (
                                    <li key={link.id}>
                                        <a href={target.href} onClick={(e) => handleLink(e, target.action)} className={linkClass}>
                                            {link.label}
                                        </a>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    {/* Contact */}
                    <div className="col-span-2 md:col-span-2 lg:col-span-4">
                        <h3 className={headingClass}>Get in Touch</h3>
                        <ul className="space-y-4 text-sm">
                            <li>
                                <a href={`tel:${contactPhone}`} onClick={() => trackConversionEvent('phone_click', { location: 'footer' })} className={`${linkClass} inline-flex items-center gap-3 group`}>
                                    <span className="w-9 h-9 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-emerald-300 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                                        <PhoneIcon className="h-4 w-4" />
                                    </span>
                                    <span>
                                        <span className="block font-semibold text-white">{contactPhone}</span>
                                        <span className="block text-xs text-slate-400">Call for bookings & roadside help</span>
                                    </span>
                                </a>
                            </li>
                            <li>
                                <a href={`mailto:${contactEmail}`} className={`${linkClass} inline-flex items-center gap-3 group`}>
                                    <span className="w-9 h-9 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-emerald-300 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                                        <MailIcon className="h-4 w-4" />
                                    </span>
                                    <span className="font-semibold text-white break-all">{contactEmail}</span>
                                </a>
                            </li>
                            <li>
                                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-start gap-3 group`}>
                                    <span className="w-9 h-9 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-emerald-300 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                                        <LocationMarkerIcon className="h-4 w-4" />
                                    </span>
                                    <span className="leading-relaxed">{address}</span>
                                </a>
                            </li>
                        </ul>

                        {pickupHubs.length > 0 && (
                            <div className="mt-5 flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-slate-400 mr-1">Pickup hubs:</span>
                                {pickupHubs.map(hub => (
                                    <span key={hub} className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 rounded-full">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                                        {hub}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Bottom bar */}
                <div className="py-6 border-t border-white/10 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-slate-400">
                    <p className="text-center lg:text-left">
                        © {new Date().getFullYear()} {footerConfig.copyrightText}
                        {footerConfig.gstNumber && <span className="hidden sm:inline"> · GSTIN {footerConfig.gstNumber}</span>}
                    </p>
                    <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                        {footerConfig.legalLinks.filter(l => l.visible).map(link => {
                            const target = legalActionMap[link.id];
                            if (!target) return null;
                            return (
                                <a key={link.id} href={target.href} onClick={(e) => handleLink(e, target.action)} className={`${linkClass} text-slate-300`}>
                                    {link.label}
                                </a>
                            );
                        })}
                        {footerConfig.showAdminLinks && (onGoToLogin || onGoToManagerLogin) && (
                            <span className="flex items-center gap-x-3 text-slate-500">
                                <span aria-hidden="true">|</span>
                                {onGoToLogin && <a href="/admin-login" onClick={(e) => handleLink(e, onGoToLogin)} className="text-slate-500 hover:text-slate-300 transition-colors">Admin</a>}
                                {onGoToManagerLogin && <a href="/manager-login" onClick={(e) => handleLink(e, onGoToManagerLogin)} className="text-slate-500 hover:text-slate-300 transition-colors">Manager</a>}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={scrollToTop}
                            aria-label="Back to top"
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-emerald-500 text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                        >
                            <ArrowUpIcon className="h-4 w-4" />
                        </button>
                    </nav>
                </div>
            </div>
        </footer>
    );
};

export default React.memo(Footer);
