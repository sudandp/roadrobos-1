import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { User } from '@supabase/supabase-js';
import { type AdminUser } from '../types';
import { type PortalRole } from '../src/adminAccess';
import { supabase } from '../src/supabaseClient';
import { KeyIcon, ShieldCheckIcon } from './icons/Icons';
import { signInWithGoogle } from '../src/auth';
import { PORTAL_PENDING_KEY } from './PortalGoogleSignIn';
import LoadingSpinner from './LoadingSpinner';
import bmwImg from '../src/assets/bikes/bmwg310r1.png';
import mt15Img from '../src/assets/bikes/yamahamt151.png';
import atherImg from '../src/assets/bikes/ather450x1.png';

interface PortalAccessPageProps {
    onGoToAdminLogin: () => void;
    onGoToManagerLogin: () => void;
    onBackToHome: () => void;
    onLoginSuccess?: (user: AdminUser) => void;
}

const ALL_STAFF_ROLES: readonly PortalRole[] = [
    'super_admin',
    'manager',
    'generalmanager',
    'servicemanager',
    'service_manager',
];

const ROLE_LABELS: Record<PortalRole, AdminUser['role']['name']> = {
    super_admin: 'Super Admin',
    manager: 'Manager',
    generalmanager: 'General Manager',
    servicemanager: 'Service Manager',
    service_manager: 'Service Manager',
};

const hasOAuthCallback = (): boolean => {
    if (typeof window === 'undefined') return false;
    return (
        window.location.hash.includes('access_token=') ||
        window.location.search.includes('code=')
    );
};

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

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
);

const PortalAccessPage: React.FC<PortalAccessPageProps> = ({
    onBackToHome,
    onLoginSuccess,
}) => {
    const [activeSlide, setActiveSlide] = useState(0);
    const [selectedPortal, setSelectedPortal] = useState<PortalId>('manager');
    const [signingIn, setSigningIn] = useState<PortalId | null>(null);
    const [verifyingPortal, setVerifyingPortal] = useState<PortalId | null>(() => {
        if (typeof window === 'undefined') return null;
        const pending = sessionStorage.getItem(PORTAL_PENDING_KEY) as PortalId | null;
        return pending && hasOAuthCallback() ? pending : null;
    });
    const [authError, setAuthError] = useState<string | null>(null);
    const onLoginSuccessRef = useRef(onLoginSuccess);
    onLoginSuccessRef.current = onLoginSuccess;
    const slide = SLIDES[activeSlide];

    const prevSlide = () => setActiveSlide((i) => (i - 1 + SLIDES.length) % SLIDES.length);
    const nextSlide = () => setActiveSlide((i) => (i + 1) % SLIDES.length);

    const handlePortalFocus = (portal: PortalId) => {
        setSelectedPortal(portal);
        setActiveSlide(portal === 'admin' ? 1 : 0);
    };

    // Handle returning from Google OAuth directly on /portal-access and route straight by server role.
    useEffect(() => {
        let cancelled = false;
        let running = false;

        const verifyPending = async (user: User | null | undefined) => {
            const pending = sessionStorage.getItem(PORTAL_PENDING_KEY) as PortalId | null;
            if (!pending || !user || cancelled || running) return;
            running = true;
            setVerifyingPortal(pending);
            setSelectedPortal(pending);
            setActiveSlide(pending === 'admin' ? 1 : 0);
            setAuthError(null);
            try {
                const { data, error } = await supabase
                    .from('admin_users')
                    .select('role')
                    .eq('user_id', user.id)
                    .maybeSingle();
                if (error) throw error;
                if (cancelled) return;
                sessionStorage.removeItem(PORTAL_PENDING_KEY);

                const role = data?.role as PortalRole | undefined;
                if (role && ALL_STAFF_ROLES.includes(role)) {
                    const normalizedRoleId = role === 'service_manager' ? 'servicemanager' : role;
                    const staffUser: AdminUser = {
                        id: user.id,
                        name:
                            user.user_metadata?.full_name ||
                            user.user_metadata?.name ||
                            user.email?.split('@')[0] ||
                            ROLE_LABELS[role] ||
                            'Staff',
                        email: user.email || '',
                        role: {
                            id: normalizedRoleId,
                            name: ROLE_LABELS[role] || 'Manager',
                            permissions: [],
                        },
                        passwordHash: '',
                    };
                    onLoginSuccessRef.current?.(staffUser);
                    return;
                }
                setAuthError(`${user.email || 'This Google account'} does not have staff portal access.`);
            } catch {
                if (!cancelled) {
                    sessionStorage.removeItem(PORTAL_PENDING_KEY);
                    setAuthError('Could not verify your staff access. Please try again.');
                }
            } finally {
                running = false;
                if (!cancelled) setVerifyingPortal(null);
            }
        };

        supabase.auth.getSession().then(({ data }) => {
            if (data.session?.user) {
                verifyPending(data.session.user);
            } else if (!hasOAuthCallback() && !cancelled) {
                setVerifyingPortal(null);
            }
        });
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
                setTimeout(() => verifyPending(session?.user), 0);
            }
        });
        return () => {
            cancelled = true;
            subscription.unsubscribe();
        };
    }, []);

    const handleGoogleSignIn = async (portal: PortalId) => {
        setAuthError(null);
        setSigningIn(portal);
        handlePortalFocus(portal);
        sessionStorage.setItem(PORTAL_PENDING_KEY, portal);
        const res = await signInWithGoogle('/portal-access');
        if (!res.success) {
            sessionStorage.removeItem(PORTAL_PENDING_KEY);
            setAuthError(res.error || 'Could not open Google sign-in. Please try again.');
            setSigningIn(null);
        }
    };

    if (verifyingPortal) {
        return (
            <LoadingSpinner
                title="Signing you in…"
                subtitle="Verifying access & opening your dashboard"
            />
        );
    }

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

                        {/* Right Quick-Select Portal Cards with Direct Google Sign-In */}
                        <div className="lg:col-span-3 order-3 flex flex-col gap-3">
                            {authError && (
                                <p
                                    role="alert"
                                    className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-[11px] font-medium text-rose-200"
                                >
                                    {authError}
                                </p>
                            )}

                            {/* Admin card */}
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => handlePortalFocus('admin')}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePortalFocus('admin'); } }}
                                className={`group w-full text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]/50 ${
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
                                <button
                                    type="button"
                                    disabled={signingIn !== null || verifyingPortal !== null}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleGoogleSignIn('admin');
                                    }}
                                    className="mt-3.5 w-full h-9 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-[11.5px] shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
                                >
                                    {signingIn === 'admin' || verifyingPortal === 'admin' ? (
                                        <span className="w-3.5 h-3.5 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
                                    ) : (
                                        <GoogleMark className="w-4 h-4 shrink-0" />
                                    )}
                                    <span>
                                        {verifyingPortal === 'admin'
                                            ? 'Verifying access…'
                                            : signingIn === 'admin'
                                            ? 'Opening Google…'
                                            : 'Sign in with Google'}
                                    </span>
                                </button>
                            </div>

                            {/* Manager card */}
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => handlePortalFocus('manager')}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePortalFocus('manager'); } }}
                                className={`group w-full text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]/50 ${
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
                                <button
                                    type="button"
                                    disabled={signingIn !== null || verifyingPortal !== null}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleGoogleSignIn('manager');
                                    }}
                                    className="mt-3.5 w-full h-9 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-[11.5px] shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13DEB9]"
                                >
                                    {signingIn === 'manager' || verifyingPortal === 'manager' ? (
                                        <span className="w-3.5 h-3.5 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
                                    ) : (
                                        <GoogleMark className="w-4 h-4 shrink-0" />
                                    )}
                                    <span>
                                        {verifyingPortal === 'manager'
                                            ? 'Verifying access…'
                                            : signingIn === 'manager'
                                            ? 'Opening Google…'
                                            : 'Sign in with Google'}
                                    </span>
                                </button>
                            </div>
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
