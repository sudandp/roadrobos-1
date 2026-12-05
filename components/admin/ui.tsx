import React, { useEffect } from 'react';

/**
 * RoAd RoBo's admin UI kit.
 * One visual language for every admin page: brand green (#084C3E) as the single
 * accent, neutral slate for text/surfaces, and status colours used only for status.
 */

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const toneStyles: Record<Tone, { soft: string; text: string; dot: string; ring: string; solid: string }> = {
    brand: { soft: 'bg-brand/[0.07]', text: 'text-brand', dot: 'bg-brand', ring: 'ring-brand/15', solid: 'bg-brand' },
    success: { soft: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', ring: 'ring-emerald-600/15', solid: 'bg-emerald-500' },
    warning: { soft: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', ring: 'ring-amber-600/20', solid: 'bg-amber-400' },
    danger: { soft: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500', ring: 'ring-rose-600/15', solid: 'bg-rose-500' },
    info: { soft: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500', ring: 'ring-sky-600/15', solid: 'bg-sky-500' },
    neutral: { soft: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400', ring: 'ring-slate-500/15', solid: 'bg-slate-300' },
};

export const formatINR = (amount: number, decimals = 0) =>
    `₹${(Number(amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;

export const formatDate = (value?: string | null, withTime = false) => {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
};

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ Layout */

export const PageHeader: React.FC<{ title: string; description?: string; actions?: React.ReactNode }> = ({ title, description, actions }) => (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
        <div className="min-w-0">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {description && <p className="mt-1 text-sm text-slate-500 max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
);

export const Panel: React.FC<{ children: React.ReactNode; className?: string; padded?: boolean }> = ({ children, className = '', padded = false }) => (
    <section className={cx('bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)]', padded && 'p-5 sm:p-6', className)}>
        {children}
    </section>
);

export const PanelHeader: React.FC<{ title: string; description?: string; actions?: React.ReactNode; className?: string }> = ({ title, description, actions, className = '' }) => (
    <div className={cx('flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 pb-4', className)}>
        <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
);

/* ------------------------------------------------------------------ Data display */

export const StatCard: React.FC<{
    label: string;
    value: React.ReactNode;
    hint?: React.ReactNode;
    icon?: React.ReactNode;
    tone?: Tone;
    onClick?: () => void;
}> = ({ label, value, hint, icon, tone = 'brand', onClick }) => {
    const t = toneStyles[tone];
    const Comp: any = onClick ? 'button' : 'div';
    return (
        <Comp
            onClick={onClick}
            className={cx(
                'text-left w-full bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 transition-all',
                onClick && 'hover:border-brand/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] font-medium text-slate-500">{label}</p>
                {icon && <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', t.soft, t.text)}>{icon}</span>}
            </div>
            <p className="mt-2 font-heading text-[26px] leading-8 font-bold tracking-tight text-slate-900 tabular-nums">{value}</p>
            {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </Comp>
    );
};

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; dot?: boolean; className?: string }> = ({ tone = 'neutral', children, dot = true, className = '' }) => {
    const t = toneStyles[tone];
    return (
        <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', t.soft, t.text, t.ring, className)}>
            {dot && <span className={cx('w-1.5 h-1.5 rounded-full', t.dot)} />}
            {children}
        </span>
    );
};

const avatarPalette = ['bg-brand/10 text-brand', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800', 'bg-slate-200 text-slate-700'];

export const Avatar: React.FC<{ name?: string; size?: 'sm' | 'md' }> = ({ name = '?', size = 'md' }) => {
    const initials = name.trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '?';
    const idx = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % avatarPalette.length;
    return (
        <span className={cx('inline-flex items-center justify-center rounded-full font-semibold shrink-0', avatarPalette[idx], size === 'sm' ? 'w-8 h-8 text-[11px]' : 'w-10 h-10 text-sm')}>
            {initials}
        </span>
    );
};

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; compact?: boolean }> = ({ icon, title, description, action, compact }) => (
    <div className={cx('flex flex-col items-center justify-center text-center px-6', compact ? 'py-8' : 'py-14')}>
        <span className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            {icon || <InboxGlyph />}
        </span>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        {description && <p className="mt-1 text-[13px] text-slate-500 max-w-sm">{description}</p>}
        {action && <div className="mt-4">{action}</div>}
    </div>
);

export const Spinner: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
    <span className={cx('inline-block rounded-full border-2 border-brand/20 border-t-brand animate-spin', className)} aria-hidden />
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
        <Spinner /> {label}
    </div>
);

export const Stars: React.FC<{ rating: number }> = ({ rating }) => (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
        {[1, 2, 3, 4, 5].map(i => (
            <svg key={i} className={cx('w-3.5 h-3.5', i <= Math.round(rating) ? 'text-amber-400' : 'text-slate-200')} viewBox="0 0 20 20" fill="currentColor">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
        ))}
    </span>
);

/* ------------------------------------------------------------------ Tables */

export const table = {
    wrap: 'overflow-x-auto',
    table: 'w-full text-sm text-left',
    thead: 'bg-slate-50/80 border-y border-slate-200/80',
    th: 'px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap',
    tbody: 'divide-y divide-slate-100',
    tr: 'hover:bg-slate-50/70 transition-colors',
    td: 'px-5 py-3.5 align-middle text-slate-700',
};

/* ------------------------------------------------------------------ Controls */

type ButtonVariant = 'brand' | 'secondary' | 'ghost' | 'danger';

const buttonVariants: Record<ButtonVariant, string> = {
    brand: 'bg-[#084C3E] text-white hover:bg-[#052D24] shadow-sm',
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-[0_1px_2px_rgba(16,24,40,0.05)]',
    ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
};

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md'; icon?: React.ReactNode }> = ({
    variant = 'brand', size = 'md', icon, className = '', children, type = 'button', ...rest
}) => (
    <button
        type={type}
        className={cx(
            'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed',
            size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
            buttonVariants[variant],
            className
        )}
        {...rest}
    >
        {icon && <span className="w-4 h-4 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">{icon}</span>}
        {children}
    </button>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'neutral' | 'danger' | 'success' | 'warning'; label: string }> = ({
    tone = 'neutral', label, className = '', children, ...rest
}) => {
    const tones = {
        neutral: 'text-slate-500 hover:text-brand hover:bg-brand/[0.07]',
        danger: 'text-slate-500 hover:text-rose-600 hover:bg-rose-50',
        success: 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50',
        warning: 'text-slate-500 hover:text-amber-700 hover:bg-amber-50',
    };
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            className={cx('inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&>svg]:w-[18px] [&>svg]:h-[18px]', tones[tone], className)}
            {...rest}
        >
            {children}
        </button>
    );
};

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: NoInfer<T>; label: string; count?: number }[]; value: T; onChange: (v: NoInfer<T>) => void }) {
    return (
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/80 p-1">
            {options.map(o => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={cx(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 h-8 text-[13px] font-medium transition-all',
                        value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    )}
                >
                    {o.label}
                    {o.count !== undefined && (
                        <span className={cx('rounded-full px-1.5 text-[11px] tabular-nums', value === o.value ? 'bg-brand/10 text-brand' : 'bg-slate-200/80 text-slate-500')}>{o.count}</span>
                    )}
                </button>
            ))}
        </div>
    );
}

export const inputCls = 'w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(16,24,40,0.04)] focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/10 transition';
export const textareaCls = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(16,24,40,0.04)] focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/10 transition resize-y';

export const Field: React.FC<{ label: string; htmlFor?: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ label, htmlFor, hint, children, className = '' }) => (
    <div className={className}>
        <label htmlFor={htmlFor} className="block text-[13px] font-medium text-slate-700 mb-1.5">{label}</label>
        {children}
        {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
);

/* ------------------------------------------------------------------ Modal */

export const Modal: React.FC<{
    title: string;
    description?: string;
    onClose: () => void;
    children: React.ReactNode;
    footer?: React.ReactNode;
    size?: 'md' | 'lg';
    as?: 'div' | 'form';
    onSubmit?: (e: React.FormEvent) => void;
}> = ({ title, description, onClose, children, footer, size = 'md', as = 'div', onSubmit }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const Body: any = as;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />
            <Body
                onSubmit={onSubmit}
                className={cx('relative w-full bg-white rounded-2xl shadow-2xl border border-slate-200/80 flex flex-col max-h-[90vh]', size === 'lg' ? 'max-w-2xl' : 'max-w-lg')}
            >
                <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-slate-100">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
                        {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
                    </div>
                    <IconButton label="Close" onClick={onClose}>
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </IconButton>
                </div>
                <div className="px-6 py-5 overflow-y-auto">{children}</div>
                {footer && <div className="flex justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/60 rounded-b-2xl">{footer}</div>}
            </Body>
        </div>
    );
};

/* ------------------------------------------------------------------ Glyphs (small, shared) */

const glyph = (d: string) => () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} /></svg>
);

export const InboxGlyph = glyph('M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4');
export const RupeeGlyph = glyph('M6 4h12M6 8h12M14 20L6 12h3a4 4 0 000-8');
export const CalendarGlyph = glyph('M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z');
export const BoltGlyph = glyph('M13 10V3L4 14h7v7l9-11h-7z');
export const BikeGlyph = glyph('M5.5 20a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm13 0a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM15 6h-3l-2.5 5.5H5.5M12 16.5V11l4-5h3.5');
export const ClockGlyph = glyph('M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z');
export const CheckGlyph = glyph('M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z');
export const ChartGlyph = glyph('M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z');
export const ReceiptGlyph = glyph('M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z');
export const PinGlyph = glyph('M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z');
export const UsersGlyph = glyph('M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z');
export const ChatGlyph = glyph('M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z');
export const StarGlyph = glyph('M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z');
export const BriefcaseGlyph = glyph('M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z');
export const TagGlyph = glyph('M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z');
export const WrenchGlyph = glyph('M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085');
export const DownloadGlyph = glyph('M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4');
export const BellGlyph = glyph('M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9');
export const RefreshGlyph = glyph('M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15');
export const PlusGlyph = glyph('M12 4v16m8-8H4');
export const SearchGlyph = glyph('M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z');
export const ArrowRightGlyph = glyph('M13 7l5 5m0 0l-5 5m5-5H6');
export const PercentGlyph = glyph('M9 14l6-6m-5.5.5h.01m4.99 5h.01M12 21a9 9 0 110-18 9 9 0 010 18z');
