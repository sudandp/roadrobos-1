import React, { useState } from 'react';
import Card from './Card';
import { type Transaction } from '../types';
import { ChevronDownIcon, EyeIcon, TrashIcon } from './icons/Icons';

interface TransactionPanelProps {
    transactions: Transaction[];
    setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
}

const TransactionManagementPanel: React.FC<TransactionPanelProps> = ({ transactions, setTransactions }) => {
    const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'month' | 'year' | 'custom'>('all');
    const [customStartDate, setCustomStartDate] = useState('');
    const [customEndDate, setCustomEndDate] = useState('');
    const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
    const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);

    // Filter transactions based on date filter
    const filteredTransactions = transactions.filter(t => {
        const transactionDate = new Date(t.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        switch (dateFilter) {
            case 'today':
                const transDate = new Date(transactionDate);
                transDate.setHours(0, 0, 0, 0);
                return transDate.getTime() === today.getTime();

            case 'month':
                return transactionDate.getMonth() === today.getMonth() &&
                    transactionDate.getFullYear() === today.getFullYear();

            case 'year':
                return transactionDate.getFullYear() === today.getFullYear();

            case 'custom':
                if (!customStartDate || !customEndDate) return true;
                const start = new Date(customStartDate);
                const end = new Date(customEndDate);
                end.setHours(23, 59, 59, 999);
                return transactionDate >= start && transactionDate <= end;

            case 'all':
            default:
                return true;
        }
    });

    const handleExport = () => {
        const headers = ["Transaction ID", "Booking ID", "Customer Name", "Amount", "Status", "Date"];
        const csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + filteredTransactions.map(t => [t.id, t.bookingId, t.customerName, t.amount, t.status, new Date(t.date).toLocaleString()].join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `transactions-${dateFilter}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDelete = (id: string) => {
        if (window.confirm('Are you sure you want to delete this transaction record?')) {
            setTransactions(currentTransactions => currentTransactions.filter(t => t.id !== id));
        }
    };

    const handleApplyCustomFilter = () => {
        if (customStartDate && customEndDate) {
            setDateFilter('custom');
            setShowCustomDatePicker(false);
        } else {
            alert('Please select both start and end dates');
        }
    };

    return (
        <div className="animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Payment Records</h1>
                    <p className="text-gray-600 mt-1">View all payment records. Showing: {filteredTransactions.length} of {transactions.length}</p>
                </div>
                <button onClick={handleExport} className="border border-primary text-primary font-semibold py-2 px-4 rounded-lg flex items-center gap-2 hover:bg-gray-50 transition">
                    Export to Excel (.csv)
                </button>
            </div>

            {/* Date Filter Controls */}
            <div className="flex flex-wrap items-center gap-4 mb-8">
                <div className="relative">
                    <button
                        onClick={() => {
                            setIsDateDropdownOpen(!isDateDropdownOpen);
                            setShowCustomDatePicker(false);
                        }}
                        className="px-5 py-3 bg-white border border-gray-100 rounded-2xl text-[11px] font-black uppercase tracking-wider text-[#0A2540] flex items-center gap-3 shadow-sm hover:border-primary transition-all active:scale-95 group min-w-[200px]"
                    >
                        <div className={`w-2 h-2 rounded-full ${dateFilter === 'custom' ? 'bg-[#0A2540]' : 'bg-primary'}`} />
                        <span>
                            {dateFilter === 'all' ? 'All Time' :
                                dateFilter === 'today' ? 'Today' :
                                    dateFilter === 'month' ? 'This Month' :
                                        dateFilter === 'year' ? 'This Year' : 'Custom Range'}
                        </span>
                        <ChevronDownIcon className={`w-4 h-4 ml-auto transition-transform duration-500 ${isDateDropdownOpen ? 'rotate-180 text-primary' : 'text-gray-300 group-hover:text-primary'}`} />
                    </button>

                    {isDateDropdownOpen && (
                        <>
                            <div className="fixed inset-0 z-40" onClick={() => setIsDateDropdownOpen(false)} />
                            <div className="absolute top-full left-0 mt-2 w-full bg-white/80 backdrop-blur-xl rounded-2xl shadow-premium border border-white/20 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-300">
                                <div className="max-h-64 overflow-y-auto scrollbar-hide space-y-1">
                                    {[
                                        { id: 'all', label: 'All Time' },
                                        { id: 'today', label: 'Today' },
                                        { id: 'month', label: 'This Month' },
                                        { id: 'year', label: 'This Year' },
                                        { id: 'custom', label: 'Custom Range', isCustom: true }
                                    ].map(opt => (
                                        <button
                                            key={opt.id}
                                            onClick={() => {
                                                if (opt.isCustom) {
                                                    setShowCustomDatePicker(true);
                                                    setIsDateDropdownOpen(false);
                                                } else {
                                                    setDateFilter(opt.id as any);
                                                    setIsDateDropdownOpen(false);
                                                    setShowCustomDatePicker(false);
                                                }
                                            }}
                                            className={`w-full text-left px-4 py-3 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-3 transition-all ${dateFilter === opt.id ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'hover:bg-gray-50/50 text-gray-400'}`}
                                        >
                                            <div className={`w-1.5 h-1.5 rounded-full ${dateFilter === opt.id ? 'bg-white' : 'bg-primary'}`} />
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Custom Date Range Picker */}
            {showCustomDatePicker && (
                <div className="flex flex-col sm:flex-row gap-4 items-end p-5 bg-gray-50/50 backdrop-blur-sm rounded-2xl border border-gray-100 animate-in fade-in slide-in-from-top-2 duration-300 mb-6">
                    <div className="flex-1 w-full">
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 ml-1">Start Date</label>
                        <input
                            type="date"
                            value={customStartDate}
                            onChange={(e) => setCustomStartDate(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                        />
                    </div>
                    <div className="flex-1 w-full">
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 ml-1">End Date</label>
                        <input
                            type="date"
                            value={customEndDate}
                            onChange={(e) => setCustomEndDate(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                        />
                    </div>
                    <button
                        onClick={handleApplyCustomFilter}
                        className="w-full sm:w-auto px-8 py-2.5 bg-primary text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95"
                    >
                        Apply Range
                    </button>
                </div>
            )}

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4">
                {filteredTransactions.length === 0 ? (
                    <Card className="p-8 text-center">
                        <p className="text-gray-500">No transactions found for the selected date range.</p>
                    </Card>
                ) : (
                    filteredTransactions.map(t => (
                        <Card key={t.id} className="p-4 space-y-3 hover-lift">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="font-medium text-text-body">{t.customerName}</div>
                                    <div className="font-mono text-xs text-text-muted">{t.id}</div>
                                </div>
                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${t.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                    {t.status}
                                </span>
                            </div>
                            <div className="border-t border-card pt-2 space-y-1 text-sm">
                                <div className="flex justify-between"><span className="text-text-muted">Amount:</span><span className="font-bold text-text-body">₹{t.amount.toFixed(2)}</span></div>
                                <div className="flex justify-between"><span className="text-text-muted">Date:</span><span className="font-medium text-text-body">{new Date(t.date).toLocaleDateString()}</span></div>
                            </div>
                            <div className="pt-2 border-t border-card flex justify-end gap-4">
                                <button className="text-primary hover:underline font-medium text-sm">View</button>
                                <button onClick={() => handleDelete(t.id)} className="text-error hover:underline font-medium text-sm">Delete</button>
                            </div>
                        </Card>
                    ))
                )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
                <Card hover className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Transaction ID</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Customer</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Amount</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Status</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Date</th>
                                    <th className="px-6 py-4 text-right text-[11px] font-black text-text-muted uppercase tracking-widest"></th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {filteredTransactions.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                            No transactions found for the selected date range.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTransactions.map(t => (
                                        <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap font-mono text-xs text-text-body">{t.id}</td>
                                            <td className="px-6 py-4 whitespace-nowrap font-medium text-text-body">{t.customerName}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-text-body font-semibold">₹{t.amount.toFixed(2)}</td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${t.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                                    {t.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-text-muted">{new Date(t.date).toLocaleDateString()}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right font-medium">
                                                <div className="flex justify-end gap-2">
                                                    <button className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="View Transaction Detail"><EyeIcon className="w-5 h-5" /></button>
                                                    <button onClick={() => handleDelete(t.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Record"><TrashIcon className="w-5 h-5" /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default TransactionManagementPanel;
