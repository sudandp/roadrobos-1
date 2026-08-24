import React, { useState, useEffect } from 'react';
import Card from './Card';
import { type Transaction } from '../types';
import { RefreshIcon, DocumentDownloadIcon } from './icons/Icons';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';

interface TransactionPanelProps {
    transactions?: Transaction[];
    setTransactions?: React.Dispatch<React.SetStateAction<Transaction[]>>;
}

const TransactionManagementPanel: React.FC<TransactionPanelProps> = () => {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Initial state matching today
    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return {
            year: today.getFullYear(),
            month: today.getMonth() + 1
        };
    });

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

    const fetchTransactions = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await api.admin.getRazorpayTransactions({
                ...filterParams
            });

            if (response.success) {
                setTransactions(response.transactions || []);
            } else {
                setError(response.error || 'Failed to fetch transactions');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching transactions');
            console.error('Transaction fetch error:', err);
        } finally {
            setTimeout(() => {
                setLoading(false);
            }, 600);
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, [filterParams]);

    // Calculate statistics from fetched data
    const totalTransactions = transactions.length;
    const totalRevenue = transactions
        .filter(t => t.status === 'Paid')
        .reduce((sum, t) => sum + (t.amount || 0), 0);
    const pendingAmount = transactions
        .filter(t => t.status === 'Pending')
        .reduce((sum, t) => sum + (t.amount || 0), 0);
    const successRate = totalTransactions > 0
        ? Math.round((transactions.filter(t => t.status === 'Paid').length / totalTransactions) * 100)
        : 0;

    const formatCurrency = (amount: number) => {
        // Razorpay amounts are in paise, divide by 100
        return `₹${(amount / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const getStatusColor = (status: string) => {
        if (status === 'Paid') return 'bg-green-100 text-green-800';
        if (status === 'Pending') return 'bg-yellow-100 text-yellow-800';
        if (status === 'Failed') return 'bg-red-100 text-red-800';
        return 'bg-gray-100 text-gray-800';
    };

    const exportToCSV = () => {
        if (transactions.length === 0) {
            alert('No transactions to export');
            return;
        }

        const headers = ['Date', 'Time', 'Customer Name', 'Email', 'UTR Number', 'Amount', 'Status', 'Payment Method'];
        const csvData = transactions.map(t => [
            new Date(t.date).toLocaleDateString('en-IN'),
            new Date(t.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            t.customerName,
            t.email || '',
            t.razorpay_order_id || t.bookingId || t.id,
            t.amount,
            t.status,
            t.payment_method || 'N/A'
        ]);

        const csvContent = [
            headers.join(','),
            ...csvData.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `transactions_report.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="animate-fade-in relative min-h-screen">
            {/* Loading Overlay */}
            {loading && (
                <div className="absolute inset-0 z-50 flex flex-col items-center justify-start pt-32 bg-white/80 backdrop-blur-[2px] transition-all duration-300">
                    <div className="sticky top-32 flex flex-col items-center w-full">
                        <div className="text-5xl font-black text-primary mb-6 animate-pulse drop-shadow-sm">{progress}%</div>
                        <div className="w-96 bg-gray-200 rounded-full h-4 overflow-hidden shadow-inner border border-gray-100">
                            <div
                                className="bg-gradient-to-r from-teal-600 to-teal-400 h-full rounded-full transition-all duration-200 ease-out shadow-[0_0_10px_rgba(20,184,166,0.5)]"
                                style={{ width: `${progress}%` }}
                            ></div>
                        </div>
                        <p className="text-gray-600 mt-4 font-semibold tracking-wide uppercase text-sm">Fetching Transactions...</p>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-text-body">Transaction Reconciliation</h1>
                    <p className="text-gray-600 mt-1">View and manage Razorpay payment transactions.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 items-center">

                    <DateRangeFilter onFilterChange={setFilterParams} initialFilterType="month" />

                    <button
                        onClick={exportToCSV}
                        className="bg-teal-700 hover:bg-teal-800 text-white font-semibold py-2.5 px-6 rounded-lg flex items-center gap-2 transition-all shadow-sm hover:shadow-md h-[42px]"
                    >
                        <DocumentDownloadIcon className="w-5 h-5" />
                        Export
                    </button>
                    <button
                        onClick={fetchTransactions}
                        disabled={loading}
                        className="bg-teal-700 hover:bg-teal-800 text-white font-semibold py-2.5 px-6 rounded-lg flex items-center gap-2 transition-all disabled:opacity-50 shadow-sm hover:shadow-md h-[42px]"
                    >
                        <RefreshIcon className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            <div className={`transition-all duration-300 ${loading ? 'opacity-40 blur-[1px] pointer-events-none' : 'opacity-100'}`}>

                {/* Stats Cards - Always Visible */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <Card className="p-5 bg-gradient-to-br from-emerald-50 to-green-50 border-l-4 border-emerald-500 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-semibold text-gray-600 mb-1">Total Credit</p>
                                <h3 className="text-2xl font-bold text-emerald-700">
                                    {formatCurrency(totalRevenue)}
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
                                    ₹0.00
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
                                    {formatCurrency(transactions.reduce((sum, t) => sum + (t.fee || 0), 0))}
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
                                    {formatCurrency(transactions.reduce((sum, t) => sum + (t.tax || 0), 0))}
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
                    {/* Simplified render logic: if loading is controlled by overlay, we just show content or empty state */}
                    {error ? (
                        <div className="p-12 text-center">
                            <div className="text-red-600 mb-4 text-lg font-medium">❌ {error}</div>
                            <button onClick={fetchTransactions} className="text-primary hover:underline font-medium">Try Again</button>
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="p-12 text-center">
                            <DocumentDownloadIcon className="w-20 h-20 mx-auto text-gray-300 mb-4" />
                            <h3 className="text-xl font-semibold text-gray-600 mb-2">No Transactions Found</h3>
                            <p className="text-gray-500">No payment data available for selected period.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                                    <tr>
                                        <th className="px-3 py-3 text-left text-xs font-bold text-gray-700 uppercase w-[10%]">Date</th>
                                        <th className="px-3 py-3 text-left text-xs font-bold text-gray-700 uppercase w-[20%]">Customer</th>
                                        <th className="px-3 py-3 text-left text-xs font-bold text-gray-700 uppercase w-[25%]">UTR Number</th>
                                        <th className="px-3 py-3 text-right text-xs font-bold text-gray-700 uppercase w-[15%]">Amount</th>
                                        <th className="px-3 py-3 text-left text-xs font-bold text-gray-700 uppercase w-[15%]">Method</th>
                                        <th className="px-3 py-3 text-center text-xs font-bold text-gray-700 uppercase w-[15%]">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-100">
                                    {transactions.map((t, idx) => (
                                        <tr key={t.id} className={`hover:bg-blue-50/30 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'}`}>
                                            <td className="px-3 py-3 whitespace-nowrap">
                                                <div className="text-sm font-medium text-gray-900">
                                                    {new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {new Date(t.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="text-sm font-medium text-gray-900">{t.customerName}</div>
                                                {t.email && t.email !== t.customerName && <div className="text-xs text-gray-500">{t.email}</div>}
                                            </td>
                                            <td className="px-3 py-3">
                                                <span className="font-mono text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded whitespace-nowrap border border-indigo-100 tracking-wide font-medium" title={t.utr || t.razorpay_payment_id || t.id}>
                                                    {t.utr ? t.utr : (t.razorpay_payment_id || t.id || '-')}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 text-right">
                                                <div className="font-bold text-green-700 whitespace-nowrap">
                                                    {formatCurrency(t.amount || 0)}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap">
                                                <span className="text-sm text-gray-700 capitalize">
                                                    {t.payment_method || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-center">
                                                <span className={`px-2 py-1 inline-flex text-xs font-semibold rounded-full ${t.status === 'Paid' || t.status === 'captured' ? 'bg-green-100 text-green-800' :
                                                    t.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                                                        t.status === 'Failed' ? 'bg-red-100 text-red-800' :
                                                            'bg-gray-100 text-gray-800'
                                                    }`}>
                                                    {t.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table >
                        </div >
                    )}
                </Card >
            </div >
        </div >
    );
};

export default TransactionManagementPanel;
