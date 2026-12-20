import React, { useState, useEffect, useMemo } from 'react';
import { type Bike } from '../../types';
import api from '../../src/api';
import {
    getDeposit,
    getWeekendRate,
    getPlanRateWithSurge,
    WEEKEND_SURGE_RATE,
} from '../../src/utils/pricing';
import {
    PageHeader,
    Panel,
    StatCard,
    Badge,
    Button,
    EmptyState,
    Spinner,
    table,
    inputCls,
    formatINR,
    RupeeGlyph,
    BikeGlyph,
    PercentGlyph,
    RefreshGlyph,
    CheckGlyph,
    SearchGlyph,
} from './ui';

interface PricingPanelProps {
    bikes: Bike[];
    setBikes: React.Dispatch<React.SetStateAction<Bike[]>>;
}

interface PriceDraft {
    hour: string;
    day: string;
    week: string;
    month: string;
    quarterly: string;
    yearly: string;
    deposit: string;
}

type PriceField = keyof PriceDraft;

const toDraft = (b: Bike): PriceDraft => ({
    hour: String(Number(b.price?.hour) || 0),
    day: String(Number(b.price?.day) || 0),
    week: String(Number(b.price?.week) || 0),
    month: String(Number(b.price?.month) || 0),
    quarterly: String(Number(b.price?.quarterly) || 0),
    yearly: String(Number(b.price?.yearly) || 0),
    deposit: String(Number(b.deposit) || 0),
});

const toNum = (v: string): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
};

const isDraftDirty = (draft: PriceDraft | undefined, bike: Bike): boolean => {
    if (!draft) return false;
    const base = toDraft(bike);
    return (Object.keys(base) as PriceField[]).some(k => toNum(draft[k]) !== toNum(base[k]));
};

const PRICE_COLUMNS: { key: PriceField; label: string; short: string; suffix: string; kind: 'short' | 'plan' | 'deposit' }[] = [
    { key: 'hour', label: 'Hourly', short: 'Hour', suffix: '/hr', kind: 'short' },
    { key: 'day', label: 'Daily', short: 'Day', suffix: '/day', kind: 'short' },
    { key: 'week', label: 'Weekly', short: 'Week', suffix: '/wk', kind: 'plan' },
    { key: 'month', label: 'Monthly', short: 'Month', suffix: '/mo', kind: 'plan' },
    { key: 'quarterly', label: 'Quarterly', short: '3 Mo', suffix: '/qtr', kind: 'plan' },
    { key: 'yearly', label: 'Yearly', short: 'Year', suffix: '/yr', kind: 'plan' },
    { key: 'deposit', label: 'Deposit', short: 'Deposit', suffix: '', kind: 'deposit' },
];

const BIKE_TYPES = ['All', 'Electric', 'Scooter', 'Gear', 'Superbike'] as const;

const numInputCls =
    'w-full min-w-[78px] h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-900 tabular-nums text-right focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition';

const PricingPanel: React.FC<PricingPanelProps> = ({ bikes, setBikes }) => {
    const [drafts, setDrafts] = useState<Record<number, PriceDraft>>({});
    const [query, setQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<typeof BIKE_TYPES[number]>('All');
    const [savingIds, setSavingIds] = useState<Record<number, boolean>>({});
    const [isSavingAll, setIsSavingAll] = useState(false);
    const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

    // Flexible auto-fill multipliers (how many day-rates equal a week/month/quarter/year plan)
    const [showTools, setShowTools] = useState(false);
    const [weekMult, setWeekMult] = useState('6');
    const [monthMult, setMonthMult] = useState('22');
    const [quarterMult, setQuarterMult] = useState('60');
    const [yearMult, setYearMult] = useState('220');
    const [bulkPercent, setBulkPercent] = useState('10');

    // Sync drafts when bikes arrive or change, without clobbering rows the admin is actively editing
    useEffect(() => {
        setDrafts(prev => {
            const next: Record<number, PriceDraft> = {};
            for (const bike of bikes) {
                next[bike.id] = prev[bike.id] && isDraftDirty(prev[bike.id], bike) ? prev[bike.id] : toDraft(bike);
            }
            return next;
        });
    }, [bikes]);

    const showToast = (tone: 'success' | 'error', text: string) => {
        setToast({ tone, text });
        setTimeout(() => setToast(current => (current?.text === text ? null : current)), 3500);
    };

    const visibleBikes = useMemo(() => {
        return bikes.filter(b => {
            if (b.availability === 'Archived') return false;
            if (typeFilter !== 'All' && b.type !== typeFilter) return false;
            if (query && !`${b.name} ${b.type}`.toLowerCase().includes(query.toLowerCase())) return false;
            return true;
        });
    }, [bikes, query, typeFilter]);

    const dirtyBikes = useMemo(
        () => bikes.filter(b => isDraftDirty(drafts[b.id], b)),
        [bikes, drafts]
    );

    const avgDayRate = useMemo(() => {
        const active = visibleBikes.filter(b => (Number(b.price?.day) || 0) > 0);
        if (active.length === 0) return 0;
        const sum = active.reduce((s, b) => s + (Number(b.price?.day) || 0), 0);
        return Math.round(sum / active.length);
    }, [visibleBikes]);

    const setField = (bikeId: number, field: PriceField, value: string) => {
        if (value !== '' && !/^\d*\.?\d*$/.test(value)) return;
        setDrafts(prev => {
            const bike = bikes.find(b => b.id === bikeId);
            const base = prev[bikeId] || (bike ? toDraft(bike) : { hour: '0', day: '0', week: '0', month: '0', quarterly: '0', yearly: '0', deposit: '0' });
            return { ...prev, [bikeId]: { ...base, [field]: value } };
        });
    };

    const revertRow = (bike: Bike) => {
        setDrafts(prev => ({ ...prev, [bike.id]: toDraft(bike) }));
    };

    const revertAll = () => {
        const reset: Record<number, PriceDraft> = {};
        for (const bike of bikes) reset[bike.id] = toDraft(bike);
        setDrafts(reset);
    };

    const applyAutoCalc = (targets: Bike[]) => {
        const wm = Number(weekMult) || 0;
        const mm = Number(monthMult) || 0;
        const qm = Number(quarterMult) || 0;
        const ym = Number(yearMult) || 0;
        if (wm <= 0 || mm <= 0 || qm <= 0 || ym <= 0) {
            showToast('error', 'Multipliers must be greater than 0.');
            return;
        }
        setDrafts(prev => {
            const next = { ...prev };
            for (const bike of targets) {
                const current = next[bike.id] || toDraft(bike);
                const day = toNum(current.day);
                if (day <= 0) continue;
                next[bike.id] = {
                    ...current,
                    week: String(Math.round(day * wm)),
                    month: String(Math.round(day * mm)),
                    quarterly: String(Math.round(day * qm)),
                    yearly: String(Math.round(day * ym)),
                };
            }
            return next;
        });
        showToast('success', `Calculated week / month / quarter / year rates for ${targets.length} model${targets.length === 1 ? '' : 's'}. Review and save to publish.`);
    };

    const applyBulkPercent = (sign: 1 | -1) => {
        const pct = Number(bulkPercent);
        if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
            showToast('error', 'Enter a percentage between 1 and 100.');
            return;
        }
        const factor = 1 + (sign * pct) / 100;
        setDrafts(prev => {
            const next = { ...prev };
            for (const bike of visibleBikes) {
                const c = next[bike.id] || toDraft(bike);
                next[bike.id] = {
                    ...c,
                    hour: String(Math.max(0, Math.round(toNum(c.hour) * factor))),
                    day: String(Math.max(0, Math.round(toNum(c.day) * factor))),
                    week: String(Math.max(0, Math.round(toNum(c.week) * factor))),
                    month: String(Math.max(0, Math.round(toNum(c.month) * factor))),
                    quarterly: String(Math.max(0, Math.round(toNum(c.quarterly) * factor))),
                    yearly: String(Math.max(0, Math.round(toNum(c.yearly) * factor))),
                };
            }
            return next;
        });
        showToast('success', `Adjusted ${visibleBikes.length} models by ${sign > 0 ? '+' : '-'}${pct}%. Click Save all changes to publish.`);
    };

    const saveBike = async (bike: Bike) => {
        const draft = drafts[bike.id];
        if (!draft) return;

        const nextPrice = {
            hour: toNum(draft.hour),
            day: toNum(draft.day),
            week: toNum(draft.week),
            month: toNum(draft.month),
            quarterly: toNum(draft.quarterly),
            yearly: toNum(draft.yearly),
        };
        const nextDeposit = toNum(draft.deposit);

        setSavingIds(prev => ({ ...prev, [bike.id]: true }));
        try {
            await api.admin.updateBike(bike.id, {
                price: nextPrice,
                deposit: nextDeposit,
            });
            setBikes(prev =>
                prev.map(b =>
                    b.id === bike.id
                        ? { ...b, price: nextPrice, deposit: nextDeposit }
                        : b
                )
            );
            showToast('success', `Updated pricing for ${bike.name} — live on website & checkout.`);
        } catch (err: any) {
            console.error('Failed to update pricing', err);
            showToast('error', err?.message || `Couldn't save pricing for ${bike.name}.`);
        } finally {
            setSavingIds(prev => ({ ...prev, [bike.id]: false }));
        }
    };

    const saveAll = async () => {
        if (dirtyBikes.length === 0) return;
        setIsSavingAll(true);
        const updatedMap = new Map<number, { price: Bike['price']; deposit: number }>();
        const failedNames: string[] = [];

        for (const bike of dirtyBikes) {
            const draft = drafts[bike.id];
            if (!draft) continue;
            const nextPrice = {
                hour: toNum(draft.hour),
                day: toNum(draft.day),
                week: toNum(draft.week),
                month: toNum(draft.month),
                quarterly: toNum(draft.quarterly),
                yearly: toNum(draft.yearly),
            };
            const nextDeposit = toNum(draft.deposit);
            try {
                await api.admin.updateBike(bike.id, {
                    price: nextPrice,
                    deposit: nextDeposit,
                });
                updatedMap.set(bike.id, { price: nextPrice, deposit: nextDeposit });
            } catch (err) {
                console.error(`Failed to update ${bike.name}`, err);
                failedNames.push(bike.name);
            }
        }

        if (updatedMap.size > 0) {
            setBikes(prev =>
                prev.map(b => {
                    const u = updatedMap.get(b.id);
                    return u ? { ...b, price: u.price, deposit: u.deposit } : b;
                })
            );
        }

        setIsSavingAll(false);
        if (failedNames.length > 0) {
            showToast('error', `Saved ${updatedMap.size}, failed: ${failedNames.join(', ')}.`);
        } else {
            showToast('success', `Published pricing for ${updatedMap.size} model${updatedMap.size === 1 ? '' : 's'} — live immediately.`);
        }
    };

    return (
        <div>
            <PageHeader
                title="Pricing & tariffs"
                description="Update hourly, daily, weekly, monthly, quarterly, yearly rates and deposits. Changes go live immediately on the website and at checkout."
                actions={
                    <Button
                        variant={showTools ? 'brand' : 'secondary'}
                        icon={<PercentGlyph />}
                        onClick={() => setShowTools(v => !v)}
                    >
                        {showTools ? 'Hide quick tools' : 'Bulk & auto-calc'}
                    </Button>
                }
            />

            {toast && (
                <div
                    role="status"
                    className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                        toast.tone === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                >
                    <span>{toast.text}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        className="text-xs underline opacity-75 hover:opacity-100"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <StatCard
                    label="Active models"
                    value={visibleBikes.length}
                    hint={`of ${bikes.filter(b => b.availability !== 'Archived').length} total`}
                    icon={<BikeGlyph />}
                />
                <StatCard
                    label="Avg. daily rate"
                    value={formatINR(avgDayRate)}
                    hint={`Sat–Sun: ${formatINR(getWeekendRate(avgDayRate))}`}
                    icon={<RupeeGlyph />}
                    tone="success"
                />
                <StatCard
                    label="Weekend surge"
                    value={`+${Math.round(WEEKEND_SURGE_RATE * 100)}%`}
                    hint="Applied automatically on Sat–Sun"
                    icon={<PercentGlyph />}
                    tone="warning"
                />
                <StatCard
                    label="Unsaved changes"
                    value={dirtyBikes.length}
                    hint={dirtyBikes.length > 0 ? 'Click Save to publish live' : 'All prices published'}
                    icon={<CheckGlyph />}
                    tone={dirtyBikes.length > 0 ? 'info' : 'neutral'}
                />
            </div>

            {showTools && (
                <Panel padded className="mb-6 bg-slate-50/70 border-brand/20">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">Auto-calculate from Daily rate</h3>
                            <p className="text-xs text-slate-500 mt-0.5 mb-3">
                                Set how many days each plan costs (e.g. 6 days for a week saves 1 day).
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <label className="text-xs text-slate-600">
                                    Week (× day)
                                    <input
                                        type="number"
                                        min="0.1"
                                        step="0.5"
                                        value={weekMult}
                                        onChange={e => setWeekMult(e.target.value)}
                                        className={`${numInputCls} mt-1 text-left`}
                                    />
                                </label>
                                <label className="text-xs text-slate-600">
                                    Month (× day)
                                    <input
                                        type="number"
                                        min="0.1"
                                        step="1"
                                        value={monthMult}
                                        onChange={e => setMonthMult(e.target.value)}
                                        className={`${numInputCls} mt-1 text-left`}
                                    />
                                </label>
                                <label className="text-xs text-slate-600">
                                    Quarter (× day)
                                    <input
                                        type="number"
                                        min="0.1"
                                        step="1"
                                        value={quarterMult}
                                        onChange={e => setQuarterMult(e.target.value)}
                                        className={`${numInputCls} mt-1 text-left`}
                                    />
                                </label>
                                <label className="text-xs text-slate-600">
                                    Year (× day)
                                    <input
                                        type="number"
                                        min="0.1"
                                        step="1"
                                        value={yearMult}
                                        onChange={e => setYearMult(e.target.value)}
                                        className={`${numInputCls} mt-1 text-left`}
                                    />
                                </label>
                            </div>
                            <div className="mt-3">
                                <Button size="sm" variant="secondary" onClick={() => applyAutoCalc(visibleBikes)}>
                                    Apply to {visibleBikes.length} shown model{visibleBikes.length === 1 ? '' : 's'}
                                </Button>
                            </div>
                        </div>

                        <div className="lg:border-l lg:border-slate-200 lg:pl-6">
                            <h3 className="text-sm font-semibold text-slate-900">Bulk percentage adjust</h3>
                            <p className="text-xs text-slate-500 mt-0.5 mb-3">
                                Quickly raise or lower all rental rates (hour → year) for the models shown below.
                            </p>
                            <div className="flex flex-wrap items-end gap-2.5">
                                <label className="text-xs text-slate-600 w-28">
                                    Percent (%)
                                    <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={bulkPercent}
                                        onChange={e => setBulkPercent(e.target.value)}
                                        className={`${numInputCls} mt-1 text-left`}
                                    />
                                </label>
                                <Button size="sm" variant="secondary" onClick={() => applyBulkPercent(1)}>
                                    Increase +{bulkPercent || 0}%
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => applyBulkPercent(-1)}>
                                    Decrease −{bulkPercent || 0}%
                                </Button>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-3">
                                Changes stay as drafts until you click <strong>Save</strong> or <strong>Save all changes</strong>.
                            </p>
                        </div>
                    </div>
                </Panel>
            )}

            <Panel>
                {/* Filter bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {BIKE_TYPES.map(t => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setTypeFilter(t)}
                                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors ${
                                    typeFilter === t
                                        ? 'bg-[#084C3E] text-white shadow-sm'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                                }`}
                            >
                                {t}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full md:w-64">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none [&>svg]:w-4 [&>svg]:h-4">
                            <SearchGlyph />
                        </span>
                        <input
                            type="search"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search bike model…"
                            className={`${inputCls} pl-9 h-9 text-xs`}
                        />
                    </div>
                </div>

                {visibleBikes.length === 0 ? (
                    <EmptyState
                        icon={<RupeeGlyph />}
                        title="No matching bike models"
                        description="Try clearing your search or switching the bike type filter."
                    />
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="lg:hidden divide-y divide-slate-100">
                            {visibleBikes.map(bike => {
                                const draft = drafts[bike.id] || toDraft(bike);
                                const dirty = isDraftDirty(draft, bike);
                                const saving = !!savingIds[bike.id];
                                return (
                                    <div key={bike.id} className={`p-4 space-y-3 ${dirty ? 'bg-amber-50/40' : ''}`}>
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img
                                                    src={bike.images[0]}
                                                    alt={bike.name}
                                                    className="w-12 h-10 object-contain rounded-lg bg-slate-50 ring-1 ring-slate-100 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-sm text-slate-900 truncate">{bike.name}</p>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <span className="text-[11px] text-slate-500">{bike.type}</span>
                                                        {dirty && <Badge tone="warning">Edited</Badge>}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => applyAutoCalc([bike])}
                                                title="Auto-fill week/month/quarter/year from daily rate"
                                            >
                                                Auto
                                            </Button>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                            {PRICE_COLUMNS.map(col => {
                                                const v = toNum(draft[col.key]);
                                                return (
                                                    <label key={col.key} className="block">
                                                        <span className="text-[11px] font-medium text-slate-500">{col.label} (₹)</span>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            inputMode="decimal"
                                                            value={draft[col.key]}
                                                            onChange={e => setField(bike.id, col.key, e.target.value)}
                                                            className={`${numInputCls} mt-1 ${dirty && toNum(draft[col.key]) !== toNum(toDraft(bike)[col.key]) ? 'border-amber-400 bg-amber-50/40' : ''}`}
                                                        />
                                                        <span className="block text-[10px] text-slate-400 mt-0.5 text-right tabular-nums">
                                                            {col.kind === 'short' && v > 0 ? `Wknd: ₹${getWeekendRate(v)}` : ''}
                                                            {col.kind === 'plan' && v > 0 ? `Avg: ₹${getPlanRateWithSurge(v)}` : ''}
                                                            {col.kind === 'deposit' && v > 0 ? `Pay: ₹${getDeposit({ deposit: v })}` : ''}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>

                                        <div className="flex justify-end gap-2 pt-1">
                                            {dirty && (
                                                <Button size="sm" variant="ghost" onClick={() => revertRow(bike)} disabled={saving}>
                                                    Revert
                                                </Button>
                                            )}
                                            <Button size="sm" onClick={() => saveBike(bike)} disabled={!dirty || saving}>
                                                {saving ? <><Spinner className="w-3.5 h-3.5 border-white/30 border-t-white" /> Saving…</> : 'Save'}
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop table */}
                        <div className={`hidden lg:block ${table.wrap}`}>
                            <table className={table.table}>
                                <thead className={table.thead}>
                                    <tr>
                                        <th className={table.th}>Model</th>
                                        {PRICE_COLUMNS.map(col => (
                                            <th key={col.key} className={`${table.th} text-right`}>
                                                {col.short} (₹)
                                            </th>
                                        ))}
                                        <th className={`${table.th} text-right`}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={table.tbody}>
                                    {visibleBikes.map(bike => {
                                        const draft = drafts[bike.id] || toDraft(bike);
                                        const base = toDraft(bike);
                                        const dirty = isDraftDirty(draft, bike);
                                        const saving = !!savingIds[bike.id];
                                        return (
                                            <tr key={bike.id} className={dirty ? 'bg-amber-50/40' : table.tr}>
                                                <td className={`${table.td} min-w-[200px]`}>
                                                    <div className="flex items-center gap-3">
                                                        <img
                                                            src={bike.images[0]}
                                                            alt=""
                                                            className="w-12 h-9 object-contain rounded-lg bg-slate-50 ring-1 ring-slate-100 shrink-0"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-slate-900 truncate">{bike.name}</p>
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <span className="text-[11px] text-slate-500">{bike.type}</span>
                                                                {dirty && <Badge tone="warning">Unsaved</Badge>}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                {PRICE_COLUMNS.map(col => {
                                                    const val = toNum(draft[col.key]);
                                                    const changed = val !== toNum(base[col.key]);
                                                    return (
                                                        <td key={col.key} className="px-2.5 py-3 align-top">
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                inputMode="decimal"
                                                                aria-label={`${bike.name} ${col.label} price`}
                                                                value={draft[col.key]}
                                                                onChange={e => setField(bike.id, col.key, e.target.value)}
                                                                className={`${numInputCls} ${changed ? 'border-amber-400 bg-amber-50/50 text-amber-950' : ''}`}
                                                            />
                                                            <span className="block text-[10px] text-slate-400 mt-1 text-right tabular-nums whitespace-nowrap">
                                                                {col.kind === 'short' && val > 0 ? `Wknd ₹${getWeekendRate(val)}` : ''}
                                                                {col.kind === 'plan' && val > 0 ? `~₹${getPlanRateWithSurge(val)} w/ surge` : ''}
                                                                {col.kind === 'deposit' && val > 0 ? `50%: ₹${getDeposit({ deposit: val })}` : ''}
                                                            </span>
                                                        </td>
                                                    );
                                                })}
                                                <td className={`${table.td} text-right whitespace-nowrap`}>
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => applyAutoCalc([bike])}
                                                            title="Auto-calculate week, month, quarter & year from daily rate"
                                                        >
                                                            <span className="inline-flex items-center gap-1 [&>svg]:w-3.5 [&>svg]:h-3.5">
                                                                <RefreshGlyph /> Auto
                                                            </span>
                                                        </Button>
                                                        {dirty && (
                                                            <Button size="sm" variant="ghost" onClick={() => revertRow(bike)} disabled={saving}>
                                                                Undo
                                                            </Button>
                                                        )}
                                                        <Button size="sm" onClick={() => saveBike(bike)} disabled={!dirty || saving}>
                                                            {saving ? <Spinner className="w-3.5 h-3.5 border-white/30 border-t-white" /> : 'Save'}
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </Panel>

            {/* Sticky save bar */}
            <div className="sticky bottom-4 z-10 mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-5 py-3.5 shadow-lg">
                <p className="text-sm text-slate-600">
                    {dirtyBikes.length > 0 ? (
                        <>
                            <span className="font-semibold text-slate-900">{dirtyBikes.length}</span> model{dirtyBikes.length === 1 ? '' : 's'} with unsaved pricing changes. Saving updates the database, website, and checkout immediately.
                        </>
                    ) : (
                        'All prices are live and synced with Supabase.'
                    )}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                    {dirtyBikes.length > 0 && (
                        <Button variant="ghost" onClick={revertAll} disabled={isSavingAll}>
                            Discard all
                        </Button>
                    )}
                    <Button onClick={saveAll} disabled={dirtyBikes.length === 0 || isSavingAll}>
                        {isSavingAll ? (
                            <>
                                <Spinner className="w-4 h-4 border-white/30 border-t-white" /> Saving all…
                            </>
                        ) : (
                            `Save all changes${dirtyBikes.length > 0 ? ` (${dirtyBikes.length})` : ''}`
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default PricingPanel;
