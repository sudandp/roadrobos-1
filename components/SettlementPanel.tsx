import React, { useState, useEffect } from 'react';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';
import {
    PageHeader, Panel, StatCard, Badge, EmptyState, LoadingState, Button, table, formatDate, type Tone,
    RupeeGlyph, ReceiptGlyph, RefreshGlyph,
} from './admin/ui';

interface Settlement {
    id: string;
    settlement_id: string;
    recon_date: string;
    credit: number;
    debit: number;
    fees: number;
    tax: number;
    utr: string;
    status: string;
    fetched_at: string;
}

// Razorpay amounts arrive in paise
const formatPaise = (amount: number) => `₹${((Number(amount) || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const getStatusText = (status: string) => {
    const s = status?.toLowerCase() || '';
    if (['processed', 'settled', 'success', 'payment', 'credit', 'refund', 'captured'].some(k => s.includes(k))) return 'Settled';
    if (['created', 'pending', 'authorized', 'initiated'].some(k => s.includes(k))) return 'Pending';
    if (s.includes('failed')) return 'Failed';
    return status ? status.charAt(0).toUpperCase() + status.slice(1) : '—';
};
const statusTone = (text: string): Tone => text === 'Settled' ? 'success' : text === 'Pending' ? 'warning' : text === 'Failed' ? 'danger' : 'neutral';

const MinusGlyph = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 12H4" /></svg>;
const BankGlyph = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" /></svg>;

const SettlementPanel: React.FC = () => {
    const [settlements, setSettlements] = useState<Settlement[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const limit = 10;

    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return { year: today.getFullYear(), month: today.getMonth() + 1 };
    });

    const fetchSettlements = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.admin.getSettlements({ ...filterParams, page, limit });
            if (response.success) {
                setSettlements(response.settlements || []);
                setTotalCount(response.total_count || 0);
            } else {
                setError(response.error || 'Failed to fetch settlements');
            }
        } catch (err: any) {
            console.error('Fetch error:', err);
            setError(err.message || 'An error occurred while fetching settlements');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettlements();
    }, [filterParams, page]);

    const sum = (key: keyof Settlement) => settlements.reduce((s, x) => s + (Number(x[key]) || 0), 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    const net = sum('credit') - sum('debit') - sum('fees') - sum('tax');

    return (
        <div>
            <PageHeader
                title="Settlements"
                description="Payouts from Razorpay to your bank account, with fees and tax."
                actions={<>
                    <DateRangeFilter onFilterChange={(params) => { setFilterParams(params); setPage(1); }} initialFilterType="month" />
                    <Button variant="secondary" icon={<RefreshGlyph />} onClick={fetchSettlements} disabled={loading}>Refresh</Button>
                </>}
            />

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <StatCard label="Credited" value={formatPaise(sum('credit'))} icon={<RupeeGlyph />} tone="success" />
                <StatCard label="Debited" value={formatPaise(sum('debit'))} hint="Refunds and adjustments" icon={<MinusGlyph />} tone="danger" />
                <StatCard label="Fees & tax" value={formatPaise(sum('fees') + sum('tax'))} hint={`${formatPaise(sum('fees'))} fees · ${formatPaise(sum('tax'))} tax`} icon={<ReceiptGlyph />} tone="neutral" />
                <StatCard label="Net to bank" value={formatPaise(net)} hint="On this page of results" icon={<BankGlyph />} tone="brand" />
            </div>

            <Panel>
                {loading ? (
                    <LoadingState label="Fetching settlements from Razorpay…" />
                ) : error ? (
                    <EmptyState title="Couldn't load settlements" description={error} action={<Button variant="secondary" size="sm" onClick={fetchSettlements}>Try again</Button>} />
                ) : settlements.length === 0 ? (
                    <EmptyState icon={<BankGlyph />} title="No settlements in this period" description="Razorpay usually settles 2–3 working days after payment." />
                ) : (
                    <>
                        <div className={table.wrap}>
                            <table className={table.table}>
                                <thead className={`${table.thead} border-t-0`}>
                                    <tr>
                                        <th className={table.th}>Settlement</th>
                                        <th className={table.th}>Date</th>
                                        <th className={`${table.th} text-right`}>Credit</th>
                                        <th className={`${table.th} text-right`}>Debit</th>
                                        <th className={`${table.th} text-right`}>Fees</th>
                                        <th className={`${table.th} text-right`}>Tax</th>
                                        <th className={table.th}>UTR</th>
                                        <th className={table.th}>Status</th>
                                    </tr>
                                </thead>
                                <tbody className={table.tbody}>
                                    {settlements.map(s => {
                                        const text = getStatusText(s.status);
                                        return (
                                            <tr key={s.id} className={table.tr}>
                                                <td className={table.td}><span className="font-mono text-xs text-slate-700 bg-slate-100 rounded-md px-2 py-1">{s.settlement_id}</span></td>
                                                <td className={`${table.td} whitespace-nowrap`}>{formatDate(s.recon_date)}</td>
                                                <td className={`${table.td} text-right font-semibold text-emerald-700 tabular-nums`}>{formatPaise(s.credit)}</td>
                                                <td className={`${table.td} text-right tabular-nums ${s.debit ? 'text-rose-600' : 'text-slate-400'}`}>{formatPaise(s.debit)}</td>
                                                <td className={`${table.td} text-right tabular-nums`}>{formatPaise(s.fees)}</td>
                                                <td className={`${table.td} text-right tabular-nums`}>{formatPaise(s.tax)}</td>
                                                <td className={`${table.td} font-mono text-xs text-slate-500 whitespace-nowrap`}>{s.utr || '—'}</td>
                                                <td className={table.td}><Badge tone={statusTone(text)}>{text}</Badge></td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {totalCount > limit && (
                            <div className="flex items-center justify-between px-5 sm:px-6 py-3 border-t border-slate-100">
                                <p className="text-xs text-slate-500">Page {page} of {totalPages} · {totalCount} settlements</p>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                                    <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </Panel>
        </div>
    );
};

export default SettlementPanel;
