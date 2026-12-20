import React from 'react';
import { type SiteContent } from '../types';
import { initialSiteContent } from '../constants';

const AppPromo: React.FC<{ content?: SiteContent['homeSections'] }> = ({ content }) => {
    const cfg = content || initialSiteContent.homeSections;

    if (!cfg.showAppPromo) return null;

    const handleStoreClick = (url: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (url && url.trim()) return;
        e.preventDefault();
        alert('RoAd RoBo’s mobile app is launching soon on Google Play & Apple App Store! Pre-registering your mobile number during booking gives you early VIP access.');
    };

    return (
        <section id="app-promo" className="py-16 bg-[#FAF7F2] font-sans relative overflow-hidden">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                <div className="bg-gradient-to-br from-[#06382B] via-[#04241C] to-[#021812] rounded-[32px] p-8 md:p-12 lg:p-14 text-white shadow-[0_25px_60px_-15px_rgba(4,36,28,0.3)] border border-emerald-500/20 relative overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-10">
                    
                    {/* Background Radial Ambient Spotlight */}
                    <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none"></div>
                    <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none"></div>

                    {/* Left Column: Heading & Feature Value Bullets */}
                    <div className="max-w-2xl text-center lg:text-left relative z-10">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/50 backdrop-blur-md text-emerald-400 border border-emerald-400/40 text-[11px] font-black uppercase tracking-wider mb-4 shadow-lg">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"></span>
                            <span className="text-white font-extrabold tracking-wider">{cfg.appPromoBadge}</span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-heading leading-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
                            {cfg.appPromoTitle}
                        </h2>
                        
                        <p className="mt-3 text-sm sm:text-base text-white font-medium leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
                            {cfg.appPromoSubtitle}
                        </p>

                        {/* Feature Badges */}
                        <div className="flex flex-wrap gap-2.5 mt-6 justify-center lg:justify-start">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 backdrop-blur-xs text-xs font-bold text-slate-200 border border-white/10">
                                <span>🔑</span>
                                <span>Keyless Bluetooth Unlock</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 backdrop-blur-xs text-xs font-bold text-slate-200 border border-white/10">
                                <span>⚡</span>
                                <span>Live Battery Tracking</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 backdrop-blur-xs text-xs font-bold text-emerald-300 border border-emerald-500/30">
                                <span>🎁</span>
                                <span>Flat ₹100 Off First Ride</span>
                            </span>
                        </div>
                    </div>

                    {/* Right Column: App Store Badges & Phone Visual */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 relative z-10 shrink-0">
                        <a
                            href={cfg.playStoreUrl || '#'}
                            target={cfg.playStoreUrl ? '_blank' : undefined}
                            rel={cfg.playStoreUrl ? 'noopener noreferrer' : undefined}
                            aria-label="Get it on Google Play"
                            onClick={handleStoreClick(cfg.playStoreUrl)}
                            className="transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-emerald-500/20 rounded-2xl overflow-hidden border border-white/20"
                        >
                            <img
                                src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg"
                                alt="Google Play Store badge"
                                className="h-14 w-auto object-contain bg-black/40 p-1"
                            />
                        </a>

                        <a
                            href={cfg.appStoreUrl || '#'}
                            target={cfg.appStoreUrl ? '_blank' : undefined}
                            rel={cfg.appStoreUrl ? 'noopener noreferrer' : undefined}
                            aria-label="Download on the App Store"
                            onClick={handleStoreClick(cfg.appStoreUrl)}
                            className="transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-emerald-500/20 rounded-2xl overflow-hidden border border-white/20"
                        >
                            <img
                                src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg"
                                alt="Apple App Store badge"
                                className="h-14 w-auto object-contain bg-black/40 p-1"
                            />
                        </a>
                    </div>

                </div>
            </div>
        </section>
    );
};

export default React.memo(AppPromo);