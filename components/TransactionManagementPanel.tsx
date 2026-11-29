import React, { useState, useEffect } from 'react';
import { type Transaction } from '../types';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';
import {
    PageHeader, Panel, StatCard, Badge, EmptyState, LoadingState, Button, Segmented, table, type Tone,
    RupeeGlyph, ClockGlyph, ReceiptGlyph, PercentGlyph, DownloadGlyph, RefreshGlyph,
} from './admin/ui';

interface TransactionPanelProps {
    transactions?: Transaction[];
    setTransactions?: React.Dispatch<React.SetStateAction<Transaction[]>>;
}

// Razorpay amounts arrive in paise
const formatPaise = (amount: number) => `₹${((Number(amount) || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const statusTone = (s: string): Tone => s === 'Paid' ? 'success' : s === 'Pending' ? 'warning' : s === 'Failed' ? 'danger' : 'neutral';

const TransactionManagementPanel: React.FC<TransactionPanelProps> = () => {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<'all' | 'Paid' | 'Pending' | 'Failed'>('all');

    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return { year: today.getFullYear(), month: today.getMonth() + 1 };
    });

    const fetchTransactions = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.admin.getRazorpayTransactions({ ...filterParams });
            if (response.success) {
                setTransactions(response.transactions || []);
            } else {
                setError(response.error || 'Failed to fetch transactions');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching transactions');
            console.error('Transaction fetch error:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, [filterParams]);

    const paid = transactions.filter(t => t.status === 'Paid');
    const totalRevenue = paid.reduce((sum, t) => sum + (t.amount || 0), 0);
    const pendingAmount = transactions.filter(t => t.status === 'Pending').reduce((sum, t) => sum + (t.amount || 0), 0);
    const totalFees = transactions.reduce((sum, t) => sum + (t.fee || 0) + (t.tax || 0), 0);
    const successRate = transactions.length > 0 ? Math.round((paid.length / transactions.length) * 100) : 0;
    const visible = transactions.filter(t => statusFilter === 'all' || t.status === statusFilter);

    const exportToCSV = () => {
        if (visible.length === 0) return;
        const headers = ['Date', 'Time', 'Customer Name', 'Email', 'Reference', 'Amount (INR)', 'Status', 'Payment Method'];
        const rows = visible.map(t => [
            new Date(t.date).toLocaleDateString('en-IN'),
            new Date(t.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            t.customerName,
            t.email || '',
            t.utr || t.razorpay_payment_id || t.razorpay_order_id || t.id,
            ((t.amount || 0) / 100).toFixed(2),
            t.status,
            t.payment_method || 'N/A'
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'transactions_report.csv';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div>
            <PageHeader
                title="Transactions"
                description="Online payments received through Razorpay."
                actions={<>
                    <DateRangeFilter onFilterChange={setFilterParams} initialFilterType="month" />
                    <Button variant="secondary" icon={<RefreshGlyph />} onClick={fetchTransactions} disabled={loading}>Refresh</Button>
                    <Button variant="secondary" icon={<DownloadGlyph />} onClick={exportToCSV} disabled={visible.length === 0}>Export CSV</Button>
                </>}
            />

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <StatCard label="Collected" value={formatPaise(totalRevenue)} hint={`${paid.length} successful payments`} icon={<RupeeGlyph />} tone="success" />
                <StatCard label="Pending" value={formatPaise(pendingAmount)} hint="Authorised, not yet captured" icon={<ClockGlyph />} tone="warning" />
                <StatCard label="Fees & tax" value={formatPaise(totalFees)} hint="Charged by Razorpay" icon={<ReceiptGlyph />} tone="neutral" />
                <StatCard label="Success rate" value={transactions.length ? `${successRate}%` : '—'} hint={`${transactions.length} attempts`} icon={<PercentGlyph />} tone="info" />
            </div>

            <Panel>
                <div className="px-5 sm:px-6 py-4">
                    <Segmented
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={(['all', 'Paid', 'Pending', 'Failed'] as const).map(s => ({ value: s, label: s === 'all' ? 'All' : s, count: s === 'all' ? transactions.length : transactions.filter(t => t.status === s).length }))}
                    />
                </div>

                {loading ? (
                    <LoadingState label="Fetching payments from Razorpay…" />
                ) : error ? (
                    <EmptyState title="Couldn't load transactions" description={error} action={<Button variant="secondary" size="sm" onClick={fetchTransactions}>Try again</Button>} />
                ) : visible.length === 0 ? (
                    <EmptyState icon={<ReceiptGlyph />} title="No transactions in this period" description="Pick a different month or date range above." />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={table.thead}>
                                <tr>
                                    <th className={table.th}>Date</th>
                                    <th className={table.th}>Customer</th>
                                    <th className={table.th}>Reference</th>
                                    <th className={table.th}>Method</th>
                                    <th className={`${table.th} text-right`}>Amount</th>
                                    <th className={table.th}>Status</th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {visible.map(t => (
                                    <tr key={t.id} className={table.tr}>
                                        <td className={`${table.td} whitespace-nowrap`}>
                                            <p className="text-slate-900">{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                            <p className="text-xs text-slate-500">{new Date(t.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                                        </td>
                                        <td className={table.td}>
                                            <p className="font-medium text-slate-900">{t.customerName}</p>
                                            {t.email && t.email !== t.customerName && <p className="text-xs text-slate-500">{t.email}</p>}
                                        </td>
                                        <td className={table.td}>
                                            <span className="font-mono text-xs text-slate-700 bg-slate-100 rounded-md px-2 py-1 whitespace-nowrap" title={t.utr || t.razorpay_payment_id || t.id}>
                                                {t.utr || t.razorpay_payment_id || t.id || '—'}
                                            </span>
                                        </td>
                                        <td className={`${table.td} capitalize`}>{t.payment_method || '—'}</td>
                                        <td className={`${table.td} text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap`}>{formatPaise(t.amount || 0)}</td>
                                        <td className={table.td}><Badge tone={statusTone(t.status)}>{t.status}</Badge></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </div>
    );
};

export default TransactionManagementPanel;
