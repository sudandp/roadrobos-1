import React, { useState, useEffect } from 'react';
import Card from './Card';
import { DocumentDownloadIcon, RefreshIcon } from './icons/Icons';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';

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

const SettlementPanel: React.FC = () => {
    const [settlements, setSettlements] = useState<Settlement[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const limit = 10;
    const [progress, setProgress] = useState(0);

    // Simulate progress
    useEffect(() => {
        let interval: any;
        if (loading) {
            setProgress(0);
            interval = setInterval(() => {
                setProgress(prev => (prev >= 95 ? 95 : prev + Math.floor(Math.random() * 15) + 5));
            }, 250);
        } else {
            setProgress(100);
        }
        return () => clearInterval(interval);
    }, [loading]);

    // Initial state matching current month
    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return {
            year: today.getFullYear(),
            month: today.getMonth() + 1
        };
    });

    const fetchSettlements = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await api.admin.getSettlements({
                ...filterParams,
                page,
                limit
            });
            // ...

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
            setTimeout(() => {
                setLoading(false);
            }, 600);
        }
    };

    useEffect(() => {
        fetchSettlements();
    }, [filterParams, page]);

    const formatCurrency = (amount: number) => {
        return `₹${(amount / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    };

    const getStatusText = (status: string) => {
        const statusLower = status?.toLowerCase() || '';
        if (['processed', 'settled', 'success', 'payment', 'credit', 'refund', 'captured'].some(k => statusLower.includes(k))) {
            return 'Settled';
        } else if (['created', 'pending', 'authorized', 'initiated'].some(k => statusLower.includes(k))) {
            return 'Pending';
        } else if (statusLower.includes('failed')) {
            return 'Failed';
        }
        return status.charAt(0).toUpperCase() + status.slice(1);
    };

    const getStatusColor = (status: string) => {
        const text = getStatusText(status);
        if (text === 'Settled') {
            return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
        } else if (text === 'Pending') {
            return 'bg-orange-100 text-orange-800 border border-orange-200';
        } else if (text === 'Failed') {
            return 'bg-red-100 text-red-800 border border-red-200';
        }
        return 'bg-gray-100 text-gray-800 border border-gray-200';
    };

    return (
        <div className="animate-fade-in relative min-h-screen">
            {/* Loading Overlay */}
            {loading && (
                <div className="absolute inset-x-0 top-[100px] bottom-0 z-50 flex flex-col items-center justify-start pt-20 bg-white/80 backdrop-blur-[2px] transition-all duration-300">
                    <div className="text-5xl font-black text-primary mb-6 animate-pulse drop-shadow-sm">{progress}%</div>
                    <div className="w-96 bg-gray-200 rounded-full h-4 overflow-hidden shadow-inner border border-gray-100">
                        <div
                            className="bg-gradient-to-r from-primary to-green-400 h-full rounded-full transition-all duration-200 ease-out shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <p className="text-gray-600 mt-4 font-semibold tracking-wide uppercase text-sm">Fetching Settlements...</p>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-text-body">Settlement Reconciliation</h1>
                    <p className="text-gray-600 mt-1">View and manage Razorpay settlement transactions and reports.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 items-center">
                    {/* Date Range Filter */}
                    <DateRangeFilter
                        onFilterChange={(params) => {
                            setFilterParams(params);
                            setPage(1); // Reset to first page
                        }}
                        initialFilterType="month"
                    />

                    {/* Refresh Button */}
                    <button
                        onClick={fetchSettlements}
                        disabled={loading}
                        className="bg-primary hover:bg-primary-light text-white font-semibold py-2.5 px-5 rounded-lg flex items-center justify-center gap-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
                    >
                        <RefreshIcon className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            <div className={`transition-all duration-300 ${loading ? 'opacity-40 blur-[1px] pointer-events-none' : 'opacity-100'}`}>

                {/* Stats Cards - Always visible */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <Card className="p-5 bg-gradient-to-br from-emerald-50 to-green-50 border-l-4 border-emerald-500 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-semibold text-gray-600 mb-1">Total Credit</p>
                                <h3 className="text-2xl font-bold text-emerald-700">
                                    {formatCurrency(settlements.reduce((sum, s) => sum + (s.credit || 0), 0))}
                                </h3>
                            </div>
                            <div className="bg-emerald-100 p-3 rounded-full">
                                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-red-50 to-pink-50 border-l-4 border-red-500 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-semibold text-gray-600 mb-1">Total Debit</p>
                                <h3 className="text-2xl font-bold text-red-700">
                                    {formatCurrency(settlements.reduce((sum, s) => sum + (s.debit || 0), 0))}
                                </h3>
                            </div>
                            <div className="bg-red-100 p-3 rounded-full">
                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-blue-50 to-indigo-50 border-l-4 border-blue-500 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-semibold text-gray-600 mb-1">Total Fees</p>
                                <h3 className="text-2xl font-bold text-blue-700">
                                    {formatCurrency(settlements.reduce((sum, s) => sum + (s.fees || 0), 0))}
                                </h3>
                            </div>
                            <div className="bg-blue-100 p-3 rounded-full">
                                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-purple-50 to-violet-50 border-l-4 border-purple-500 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-semibold text-gray-600 mb-1">Total Tax</p>
                                <h3 className="text-2xl font-bold text-purple-700">
                                    {formatCurrency(settlements.reduce((sum, s) => sum + (s.tax || 0), 0))}
                                </h3>
                            </div>
                            <div className="bg-purple-100 p-3 rounded-full">
                                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                                </svg>
                            </div>
                        </div>
                    </Card>
                </div>


                {/* Table */}
                <Card className="overflow-hidden shadow-md">
                    {error ? (
                        <div className="p-12 text-center">
                            <div className="text-red-600 mb-4 text-lg font-medium">❌ {error}</div>
                            <button onClick={fetchSettlements} className="text-primary hover:underline font-medium">Try Again</button>
                        </div>
                    ) : settlements.length === 0 ? (
                        <div className="p-12 text-center">
                            <DocumentDownloadIcon className="w-20 h-20 mx-auto text-gray-300 mb-4" />
                            <h3 className="text-xl font-semibold text-gray-600 mb-2">No Settlements Found</h3>
                            <p className="text-gray-500">No settlement data available for selected period.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                                    <tr>
                                        <th className="px-5 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Settlement ID</th>
                                        <th className="px-5 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Recon Date</th>
                                        <th className="px-5 py-4 text-right text-xs font-bold text-green-700 uppercase tracking-wider">Credit</th>
                                        <th className="px-5 py-4 text-right text-xs font-bold text-red-700 uppercase tracking-wider">Debit</th>
                                        <th className="px-5 py-4 text-right text-xs font-bold text-blue-700 uppercase tracking-wider">Fees</th>
                                        <th className="px-5 py-4 text-right text-xs font-bold text-purple-700 uppercase tracking-wider">Tax</th>
                                        <th className="px-5 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">UTR</th>
                                        <th className="px-5 py-4 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-100">
                                    {settlements.map((s, idx) => (
                                        <tr key={s.id} className={`hover:bg-blue-50/30 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'}`}>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <span className="font-mono text-xs text-gray-700 font-medium bg-gray-100 px-2 py-1 rounded">
                                                    {s.settlement_id}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap text-gray-600 font-medium">
                                                {formatDate(s.recon_date)}
                                            </td>
                                            <td className="px-5 py-4 text-right font-bold text-green-700">
                                                {formatCurrency(s.credit)}
                                            </td>
                                            <td className="px-5 py-4 text-right font-bold text-red-700">
                                                {formatCurrency(s.debit)}
                                            </td>
                                            <td className="px-5 py-4 text-right font-medium text-blue-700">
                                                {formatCurrency(s.fees)}
                                            </td>
                                            <td className="px-5 py-4 text-right font-medium text-purple-700">
                                                {formatCurrency(s.tax)}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap text-gray-500 text-xs font-mono">
                                                {s.utr || '-'}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap text-center">
                                                <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(s.status)}`}>
                                                    {getStatusText(s.status)}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
};

export default SettlementPanel;
