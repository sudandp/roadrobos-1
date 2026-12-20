import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyIcon, ShieldCheckIcon } from './icons/Icons';
import bmwImg from '../src/assets/bikes/bmwg310r1.png';
import mt15Img from '../src/assets/bikes/yamahamt151.png';
import atherImg from '../src/assets/bikes/ather450x1.png';

interface PortalAccessPageProps {
    onGoToAdminLogin: () => void;
    onGoToManagerLogin: () => void;
    onBackToHome: () => void;
}

type PortalId = 'admin' | 'manager';

interface ShowcaseSlide {
    id: string;
    label: string;
    subtitle: string;
    image: string;
    swatch: string;
    glow: string;
    specs: { k: string; v: string }[];
}

const SLIDES: ShowcaseSlide[] = [
    {
        id: 'bmw',
        label: 'BMW G 310 R',
        subtitle: 'Command Center · Full System Control',
        image: bmwImg,
        swatch: '#13DEB9',
        glow: 'radial-gradient(circle at 50% 48%, rgba(19,222,185,0.28) 0%, rgba(8,76,62,0.52) 32%, rgba(7,16,14,0) 70%)',
        specs: [
            { k: 'PORTAL', v: 'Admin & Ops' },
            { k: 'AUTH', v: 'Google OAuth' },
            { k: 'ACCESS', v: 'Role-Verified' },
            { k: 'SYNC', v: 'Realtime DB' },
        ],
    },
    {
        id: 'mt15',
        label: 'Yamaha MT-15',
        subtitle: 'Live Fleet · Dispatch & Monitoring',
        image: mt15Img,
        swatch: '#FA896B',
        glow: 'radial-gradient(circle at 50% 48%, rgba(250,137,107,0.30) 0%, rgba(154,52,18,0.42) 34%, rgba(7,16,14,0) 70%)',
        specs: [
            { k: 'FLEET', v: 'Multi-Hub' },
            { k: 'BOOKINGS', v: 'Live Queue' },
            { k: 'PRICING', v: 'Dynamic' },
            { k: 'SECURITY', v: 'RLS Enabled' },
        ],
    },
    {
        id: 'ather',
        label: 'Ather 450X',
        subtitle: 'Electric Mobility · Service & Readiness',
        image: atherImg,
        swatch: '#38BDF8',
        glow: 'radial-gradient(circle at 50% 48%, rgba(56,189,248,0.28) 0%, rgba(8,76,62,0.48) 34%, rgba(7,16,14,0) 70%)',
        specs: [
            { k: 'CATEGORY', v: 'EV Fleet' },
            { k: 'SERVICE', v: 'Track Logs' },
            { k: 'HANDOVER', v: 'KYC Verified' },
            { k: 'UPTIME', v: '24/7 Ready' },
        ],
    },
];

const PortalAccessPage: React.FC<PortalAccessPageProps> = ({
    onGoToAdminLogin,
    onGoToManagerLogin,
    onBackToHome,
}) => {
    const [activeSlide, setActiveSlide] = useState(0);
    const [selectedPortal, setSelectedPortal] = useState<PortalId>('manager');
    const slide = SLIDES[activeSlide];

    const prevSlide = () => setActiveSlide((i) => (i - 1 + SLIDES.length) % SLIDES.length);
    const nextSlide = () => setActiveSlide((i) => (i + 1) % SLIDES.length);

    const handlePortalFocus = (portal: PortalId) => {
        setSelectedPortal(portal);
        setActiveSlide(portal === 'admin' ? 1 : 0);
    };

    const handleEnterSelected = () => {
        if (selectedPortal === 'admin') onGoToAdminLogin();
        else onGoToManagerLogin();
    };

    return (
        <div className="min-h-screen w-full bg-[#0B0F0E] flex font-sans relative overflow-hidden">
            {/* Main Showcase Full-Page Stage */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="relative z-10 w-full min-h-screen bg-[#0B0F0E] overflow-hidden flex flex-col lg:flex-row"
            >
                {/* Main Canvas Area */}
                <div className="relative flex-1 flex flex-col justify-between p-5 sm:p-8 lg:px-12 lg:py-8 overflow-hidden min-h-screen">
                    {/* Dynamic Center Radial Spotlight (Ref Image 2) */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 transition-all duration-700"
                        style={{ background: slide.glow }}
                    />

                    {/* Subtle Editorial Top Header */}
                    <header className="relative z-10 flex items-center justify-between gap-4">
                        <button
                            type="button"
                            onClick={onBackToHome}
                            aria-label="Return to RoAd RoBo's home page"
                            className="group inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50 rounded-xl"
                        >
                            <span className="w-9 h-9 rounded-xl bg-white/95 p-1 flex items-center justify-center shadow-md shrink-0 group-hover:scale-105 transition-transform">
                                <img
                                    src="/logo-mark.png"
                                    alt=""
                                    width={28}
                                    height={28}
                                    className="w-full h-full object-contain"
                                />
                            </span>
                            <span className="text-left leading-tight">
                                <span className="block font-heading text-sm font-extrabold tracking-tight text-white">
                                    RoAd <span className="text-[#13DEB9]">RoBo's</span>
                                </span>
                                <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-white/45">
                                    Staff Console
                                </span>
                            </span>
                        </button>

                        {/* Center minimal nav switcher (Ref Image 1 & 2) */}
                        <nav
                            aria-label="Portal switch"
                            className="hidden sm:flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 p-1 backdrop-blur-sm"
                        >
                            <button
                                type="button"
                                onClick={() => handlePortalFocus('admin')}
                                className={`px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                                    selectedPortal === 'admin'
                                        ? 'bg-[#EA580C] text-white shadow-sm'
                                        : 'text-white/65 hover:text-white'
                                }`}
                            >
                                Admin Portal
                            </button>
                            <button
                                type="button"
                                onClick={() => handlePortalFocus('manager')}
                                className={`px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                                    selectedPortal === 'manager'
                                        ? 'bg-[#084C3E] text-white shadow-sm ring-1 ring-[#13DEB9]/40'
                                        : 'text-white/65 hover:text-white'
                                }`}
                            >
                                Manager Portal
                            </button>
                        </nav>

                        <button
                            type="button"
                            onClick={onBackToHome}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-white/70 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50"
                        >
                            <span>←</span>
                            <span className="hidden sm:inline">Website</span>
                        </button>
                    </header>

                    {/* Center 3-Column Editorial Showcase (Ref Image 1 + 2) */}
                    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-4 my-6 lg:my-2 flex-1">
                        {/* Left Spec & Title Column (Ref Image 2) */}
                        <div className="lg:col-span-4 order-2 lg:order-1 text-center lg:text-left">
                            <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#13DEB9]">
                                <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: slide.swatch }}
                                />
                                Portal Access · Authorized Only
                            </span>

                            <h1 className="mt-2 font-heading text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-white leading-[1.08]">
                                {selectedPortal === 'admin' ? 'Admin Portal' : 'Manager Portal'}
                            </h1>

                            <p className="mt-2.5 text-xs sm:text-[13px] text-white/60 leading-relaxed max-w-sm mx-auto lg:mx-0">
                                {selectedPortal === 'admin'
                                    ? 'Full command over fleet, dynamic pricing, bookings, finance settlements, staff roles, and site content.'
                                    : 'Day-to-day hub operations, live vehicle availability, customer handovers, and service desk logs.'}
                            </p>

                            {/* Compact Key-Value Spec Table (Ref Image 2) */}
                            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 max-w-xs mx-auto lg:mx-0 text-left border-t border-white/10 pt-4">
                                {slide.specs.map((s) => (
                                    <div key={s.k}>
                                        <dt className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">
                                            {s.k}
                                        </dt>
                                        <dd className="text-xs font-bold text-white/90 mt-0.5">{s.v}</dd>
                                    </div>
                                ))}
                            </dl>

                            {/* Swatch Dots (Ref Image 2 color picker) */}
                            <div className="mt-5 flex items-center justify-center lg:justify-start gap-3">
                                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">
                                    Showcase
                                </span>
                                <div className="flex items-center gap-2">
                                    {SLIDES.map((s, idx) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => setActiveSlide(idx)}
                                            aria-label={`Preview ${s.label}`}
                                            className={`w-5 h-5 rounded-full transition-all flex items-center justify-center ${
                                                idx === activeSlide
                                                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0B0F0E] scale-110'
                                                    : 'opacity-55 hover:opacity-100'
                                            }`}
                                            style={{ backgroundColor: s.swatch }}
                                        />
                                    ))}
                                </div>
                            </div>

                            {/* Primary Action Button */}
                            <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleEnterSelected}
                                    className={`inline-flex items-center gap-2.5 h-11 px-6 rounded-xl text-sm font-bold text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 ${
                                        selectedPortal === 'admin'
                                            ? 'bg-[#EA580C] hover:bg-[#C2410C] shadow-[#EA580C]/25 focus-visible:ring-[#EA580C]/30'
                                            : 'bg-[#084C3E] hover:bg-[#0D6B57] border border-[#13DEB9]/40 shadow-[#084C3E]/30 focus-visible:ring-[#13DEB9]/30'
                                    }`}
                                >
                                    {selectedPortal === 'admin' ? (
                                        <KeyIcon className="w-4 h-4" />
                                    ) : (
                                        <ShieldCheckIcon className="w-4 h-4" />
                                    )}
                                    <span>
                                        Enter {selectedPortal === 'admin' ? 'Admin' : 'Manager'} Portal
                                    </span>
                                    <span className="opacity-70 tracking-tighter">››</span>
                                </button>
                            </div>
                        </div>

                        {/* Center Floating Bike Spotlight (Ref Image 1 + 2) */}
                        <div className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-center justify-center relative">
                            <div className="relative w-full max-w-[440px] aspect-[4/3] flex items-center justify-center">
                                {/* Floor shadow */}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 w-[72%] h-7 rounded-full bg-black/70 blur-xl"
                                />
                                <AnimatePresence mode="wait">
                                    <motion.img
                                        key={slide.id}
                                        src={slide.image}
                                        alt={slide.label}
                                        initial={{ opacity: 0, x: 24, scale: 0.94 }}
                                        animate={{ opacity: 1, x: 0, scale: 1 }}
                                        exit={{ opacity: 0, x: -24, scale: 0.94 }}
                                        transition={{ duration: 0.35, ease: 'easeOut' }}
                                        className="relative z-10 w-full h-full object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.65)] select-none"
                                        draggable={false}
                                    />
                                </AnimatePresence>
                            </div>
                            <p className="text-[11px] font-semibold text-white/45 tracking-wide -mt-2">
                                {slide.label} · <span className="text-white/30">{slide.subtitle}</span>
                            </p>
                        </div>

                        {/* Right Quick-Select Portal Cards (compact, sleek glass) */}
                        <div className="lg:col-span-3 order-3 flex flex-col gap-3">
                            {/* Admin card */}
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedPortal === 'admin') onGoToAdminLogin();
                                    else handlePortalFocus('admin');
                                }}
                                className={`group w-full text-left rounded-2xl p-4 border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]/50 ${
                                    selectedPortal === 'admin'
                                        ? 'bg-white/[0.09] border-[#EA580C]/60 shadow-[0_8px_30px_-10px_rgba(234,88,12,0.35)]'
                                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/25'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#EA580C]/20 text-[#FB923C] border border-[#EA580C]/30 shrink-0">
                                        <KeyIcon className="w-4 h-4" />
                                    </span>
                                    <span className="text-[9px] font-bold uppercase tracking-[0.16em] px-2 py-0.5 rounded-full bg-[#EA580C]/15 text-[#FDBA74] border border-[#EA580C]/30">
                                        Full Access
                                    </span>
                                </div>
                                <h2 className="mt-3 text-sm font-extrabold text-white">Admin Portal</h2>
                                <p className="mt-1 text-[11px] text-white/55 leading-snug">
                                    Pricing, bookings, settlements &amp; staff roles.
                                </p>
                                <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#FB923C]">
                                    <span
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onGoToAdminLogin();
                                        }}
                                        className="hover:underline"
                                    >
                                        Sign In →
                                    </span>
                                </div>
                            </button>

                            {/* Manager card */}
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedPortal === 'manager') onGoToManagerLogin();
                                    else handlePortalFocus('manager');
                                }}
                                className={`group w-full text-left rounded-2xl p-4 border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50 ${
                                    selectedPortal === 'manager'
                                        ? 'bg-white/[0.09] border-[#13DEB9]/55 shadow-[0_8px_30px_-10px_rgba(19,222,185,0.28)]'
                                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/25'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#084C3E] text-[#13DEB9] border border-[#13DEB9]/30 shrink-0">
                                        <ShieldCheckIcon className="w-4 h-4" />
                                    </span>
                                    <span className="text-[9px] font-bold uppercase tracking-[0.16em] px-2 py-0.5 rounded-full bg-[#13DEB9]/15 text-[#13DEB9] border border-[#13DEB9]/30">
                                        Operations
                                    </span>
                                </div>
                                <h2 className="mt-3 text-sm font-extrabold text-white">Manager Portal</h2>
                                <p className="mt-1 text-[11px] text-white/55 leading-snug">
                                    Fleet dispatch, pickups &amp; service logs.
                                </p>
                                <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#13DEB9]">
                                    <span
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onGoToManagerLogin();
                                        }}
                                        className="hover:underline"
                                    >
                                        Sign In →
                                    </span>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Bottom Controls Bar (Ref Image 2 circular arrows + trust notice) */}
                    <footer className="relative z-10 flex items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
                        <span className="inline-flex items-center gap-2 text-[11px] text-white/50 font-medium">
                            <svg
                                className="w-3.5 h-3.5 text-[#13DEB9] shrink-0"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                />
                            </svg>
                            Protected by Google OAuth · Authorized personnel only
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={prevSlide}
                                aria-label="Previous bike"
                                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.15] border border-white/10 text-white/80 hover:text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50"
                            >
                                ←
                            </button>
                            <button
                                type="button"
                                onClick={nextSlide}
                                aria-label="Next bike"
                                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.15] border border-white/10 text-white/80 hover:text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50"
                            >
                                →
                            </button>
                        </div>
                    </footer>
                </div>

                {/* Slim Editorial Right Vertical Rail (Ref Image 1) */}
                <aside className="hidden lg:flex w-14 flex-col items-center justify-between py-7 bg-white border-l border-slate-200/20 shrink-0">
                    <span className="text-[11px] font-black tracking-tighter text-[#084C3E]">RR</span>

                    <span
                        className="text-[9px] font-bold uppercase tracking-[0.26em] text-slate-400 whitespace-nowrap select-none"
                        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                        RoAd RoBo's · Bengaluru
                    </span>

                    <div className="flex flex-col items-center gap-2">
                        {SLIDES.map((s, idx) => (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => setActiveSlide(idx)}
                                aria-label={`Slide ${idx + 1}: ${s.label}`}
                                className={`rounded-full transition-all ${
                                    idx === activeSlide
                                        ? 'w-2 h-5 bg-[#084C3E]'
                                        : 'w-1.5 h-1.5 bg-slate-300 hover:bg-slate-400'
                                }`}
                            />
                        ))}
                    </div>
                </aside>
            </motion.div>
        </div>
    );
};

export default PortalAccessPage;
