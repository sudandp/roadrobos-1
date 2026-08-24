import React, { useState, useEffect } from 'react';
import Card from './Card';
import { supabase } from '../src/supabaseClient';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';

interface Booking {
    id: string;
    booking_id: string;
    user_name: string;
    user_email: string;
    user_phone: string;
    bike_name: string;
    pickup_date: string;
    pickup_time: string;
    drop_date: string;
    drop_time: string;
    pickup_location: string;
    total_fare: number;
    payment_mode: string;
    payment_status: string;
    created_at: string;
    status?: string;
}

const BookingManagementPanel: React.FC = () => {
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState(0);
    const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
    const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending'>('all');

    // Date Filter State - Defaults to Current Month
    const [dateParams, setDateParams] = useState<FilterParams>(() => {
        const today = new Date();
        return {
            year: today.getFullYear(),
            month: today.getMonth() + 1
        };
    });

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

    useEffect(() => {
        fetchBookings();
    }, [dateParams]);

    const fetchBookings = async () => {
        try {
            setLoading(true);

            let query = supabase
                .from('bookings')
                .select(`
                    *,
                    users ( name, email, phone ),
                    bikes ( name ),
                    rider_information ( user_name, contact_number, email_id )
                `)
                .order('created_at', { ascending: false });

            // Apply Date Filters
            if (dateParams.startDate && dateParams.endDate) {
                // Custom Range or Year
                query = query.gte('created_at', `${dateParams.startDate} 00:00:00`)
                    .lte('created_at', `${dateParams.endDate} 23:59:59`);
            } else if (dateParams.year && dateParams.month && dateParams.day) {
                // Specific Day
                const dateStr = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-${String(dateParams.day).padStart(2, '0')}`;
                query = query.gte('created_at', `${dateStr} 00:00:00`)
                    .lte('created_at', `${dateStr} 23:59:59`);
            } else if (dateParams.year && dateParams.month) {
                // Specific Month
                const start = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-01`;
                const lastDay = new Date(dateParams.year, dateParams.month, 0).getDate();
                const end = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-${lastDay}`;
                query = query.gte('created_at', `${start} 00:00:00`)
                    .lte('created_at', `${end} 23:59:59`);
            }

            const { data, error } = await query;

            if (error) throw error;

            const formattedData = (data || []).map((b: any) => ({
                ...b,
                user_name: b.rider_information?.user_name || b.user_name || b.users?.name || 'Guest User',
                user_email: b.rider_information?.email_id || b.user_email || b.users?.email || 'N/A',
                user_phone: b.rider_information?.contact_number || b.user_phone || b.users?.phone || 'N/A',
                bike_name: b.vehicle_name || b.bikes?.name || 'Unknown Bike',
                total_fare: Number(b.total_payable || b.total_fare || 0)
            }));

            setBookings(formattedData);
        } catch (error) {
            console.error('Error fetching bookings:', error);
        } finally {
            setTimeout(() => {
                setLoading(false);
            }, 600);
        }
    };

    const handleMarkPaid = async (bookingId: string) => {
        if (!confirm('Are you sure you want to mark this booking as PAID? Cash should be collected.')) return;

        try {
            await api.booking.updatePaymentStatus(bookingId, 'Paid', 'CASH');
            setBookings(prev => prev.map(b =>
                b.id === bookingId
                    ? { ...b, payment_status: 'Paid', payment_mode: 'CASH' }
                    : b
            ));
            alert('Payment marked as Collected/Paid.');
        } catch (error) {
            console.error('Error updating payment:', error);
            alert('Failed to update payment status.');
        }
    };

    const isActiveBooking = (booking: Booking) => {
        const dropDate = new Date(`${booking.drop_date}T${booking.drop_time}`);
        return dropDate >= new Date();
    };

    const filteredBookings = bookings.filter(b => {
        if (filter === 'active' && !isActiveBooking(b)) return false;
        if (filter === 'completed' && isActiveBooking(b)) return false;
        if (filter === 'cancelled' && b.status !== 'Cancelled') return false;
        if (paymentFilter === 'paid' && b.payment_status?.toLowerCase() !== 'paid') return false;
        if (paymentFilter === 'pending' && b.payment_status?.toLowerCase() === 'paid') return false;
        return true;
    });

    const activeBookings = bookings.filter(isActiveBooking);
    const completedBookings = bookings.filter(b => !isActiveBooking(b));

    // Stats Calculations for Current View
    const totalRevenue = bookings
        .filter(b => b.payment_status?.toLowerCase() === 'paid')
        .reduce((sum, b) => sum + (b.total_fare || 0), 0);

    const pendingRevenue = bookings
        .filter(b => b.payment_status?.toLowerCase() !== 'paid')
        .reduce((sum, b) => sum + (b.total_fare || 0), 0);

    const handleExport = () => {
        const headers = ["Booking ID", "Customer", "Email", "Phone", "Bike", "Pickup", "Drop-off", "Amount", "Payment Mode", "Payment Status"];
        const csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + filteredBookings.map(b => [
                b.booking_id,
                b.user_name,
                b.user_email,
                b.user_phone,
                b.bike_name,
                `${b.pickup_date} ${b.pickup_time}`,
                `${b.drop_date} ${b.drop_time}`,
                b.total_fare,
                b.payment_mode,
                b.payment_status
            ].join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        const url = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv' }));
        link.setAttribute("href", url);
        link.setAttribute("download", `bookings-${filter}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const formatCurrency = (amount: number) => {
        return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
                                className="bg-gradient-to-r from-primary to-green-400 h-full rounded-full transition-all duration-200 ease-out shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                                style={{ width: `${progress}%` }}
                            ></div>
                        </div>
                        <p className="text-gray-600 mt-4 font-semibold tracking-wide uppercase text-sm">Fetching Data...</p>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold font-sans">Bookings</h1>
                    <p className="text-gray-600 mt-1">
                        Manage all bike rental bookings.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-center w-full sm:w-auto">
                    <DateRangeFilter
                        onFilterChange={setDateParams}
                        initialFilterType="month"
                    />

                    <button
                        onClick={handleExport}
                        className="bg-primary text-white font-semibold py-2.5 px-4 rounded-lg hover:shadow-lg transition flex items-center gap-2 whitespace-nowrap h-[42px]"
                    >
                        📥 Export to CSV
                    </button>
                </div>
            </div>

            <div className={`transition-all duration-300 ${loading ? 'opacity-40 blur-[1px] pointer-events-none' : 'opacity-100'}`}>

                {/* Stats Cards (Flexy Modern Style) */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    {/* Total Revenue */}
                    <Card className="p-5 hover:-translate-y-0.5 transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Total Revenue</p>
                                <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">
                                    {formatCurrency(totalRevenue)}
                                </h3>
                            </div>
                            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    {/* Pending Payments */}
                    <Card className="p-5 hover:-translate-y-0.5 transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Pending Payments</p>
                                <h3 className="text-2xl font-extrabold text-rose-600 mt-1">
                                    {formatCurrency(pendingRevenue)}
                                </h3>
                            </div>
                            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    {/* Active Rentals */}
                    <Card className="p-5 hover:-translate-y-0.5 transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Active Rides</p>
                                <h3 className="text-2xl font-extrabold text-cyan-600 mt-1">
                                    {activeBookings.length}
                                </h3>
                            </div>
                            <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                            </div>
                        </div>
                    </Card>

                    {/* Completed Rides */}
                    <Card className="p-5 hover:-translate-y-0.5 transition-all">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Completed</p>
                                <h3 className="text-2xl font-extrabold text-indigo-600 mt-1">
                                    {completedBookings.length}
                                </h3>
                            </div>
                            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                        </div>
                    </Card>
                </div>


                {/* Modern Filter Bar */}
                <Card className="p-5 mb-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC] block mb-2">Booking Status</span>
                            <div className="flex flex-wrap gap-2">
                                {['all', 'active', 'completed'].map((status) => (
                                    <button
                                        key={status}
                                        onClick={() => setFilter(status as any)}
                                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all capitalize ${filter === status
                                            ? 'bg-primary text-white shadow-sm'
                                            : 'bg-[#F4F7FB] text-[#7C8FAC] hover:bg-slate-200/80 hover:text-[#2A3547]'
                                            }`}
                                    >
                                        {status === 'all' ? `All (${bookings.length})` :
                                            status === 'active' ? `Active (${activeBookings.length})` :
                                                `Completed (${completedBookings.length})`}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC] block mb-2">Payment Status</span>
                            <div className="flex flex-wrap gap-2">
                                {['all', 'paid', 'pending'].map((status) => (
                                    <button
                                        key={status}
                                        onClick={() => setPaymentFilter(status as any)}
                                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all capitalize ${paymentFilter === status
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'bg-[#F4F7FB] text-[#7C8FAC] hover:bg-slate-200/80 hover:text-[#2A3547]'
                                            }`}
                                    >
                                        {status === 'all' ? 'All Payments' : status === 'paid' ? 'Paid' : 'Pending / Cash'}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-4">
                    {filteredBookings.length === 0 ? (
                        <Card className="p-8 text-center">
                            <p className="text-gray-500">No bookings found matching the selected filters.</p>
                        </Card>
                    ) : (
                        filteredBookings.map(booking => {
                            const isActive = isActiveBooking(booking);
                            return (
                                <Card key={booking.id} className="p-5 space-y-3">
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-500 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                                                {(booking.user_name || 'U').charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="font-mono text-xs font-bold text-primary">{booking.booking_id}</div>
                                                <div className="text-sm font-bold text-[#2A3547]">{booking.user_name}</div>
                                                <div className="text-xs text-[#7C8FAC]">{booking.user_phone}</div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full ${isActive ? 'bg-cyan-50 text-cyan-600 border border-cyan-200/60' : 'bg-slate-100 text-slate-700'
                                                }`}>
                                                {isActive ? 'Active' : 'Completed'}
                                            </span>
                                            <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full ${booking.payment_status?.toLowerCase() === 'paid'
                                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/60'
                                                : 'bg-amber-50 text-amber-600 border border-amber-200/60'
                                                }`}>
                                                {booking.payment_status || 'Pending'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="border-t border-[#EAEFF4] pt-3 space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-[#7C8FAC]">Vehicle:</span>
                                            <span className="font-semibold text-[#2A3547]">{booking.bike_name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#7C8FAC]">Pickup Point:</span>
                                            <span className="font-medium text-[#2A3547]">{booking.pickup_location || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#7C8FAC]">Schedule:</span>
                                            <span className="font-medium text-[#2A3547]">{booking.pickup_date} → {booking.drop_date}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#7C8FAC]">Total Fare:</span>
                                            <span className="font-extrabold text-primary text-sm">₹{(booking.total_fare || 0).toFixed(2)}</span>
                                        </div>
                                    </div>

                                    {booking.payment_status?.toLowerCase() !== 'paid' && (
                                        <div className="pt-3 border-t border-[#EAEFF4]">
                                            <button
                                                onClick={() => handleMarkPaid(booking.id)}
                                                className="w-full text-xs font-bold bg-emerald-600 text-white py-2 rounded-full hover:bg-emerald-700 transition shadow-sm"
                                            >
                                                Mark Cash Collected / Paid
                                            </button>
                                        </div>
                                    )}
                                </Card>
                            );
                        })
                    )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block">
                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-[#F8FAFC] border-b border-[#EAEFF4]">
                                    <tr className="text-[#7C8FAC] uppercase font-bold tracking-wider">
                                        <th className="px-5 py-3.5">Booking ID</th>
                                        <th className="px-5 py-3.5">Customer</th>
                                        <th className="px-5 py-3.5">Bike Model</th>
                                        <th className="px-5 py-3.5">Pickup</th>
                                        <th className="px-5 py-3.5">Drop-off</th>
                                        <th className="px-5 py-3.5">Amount</th>
                                        <th className="px-5 py-3.5">Payment</th>
                                        <th className="px-5 py-3.5">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EAEFF4]">
                                    {filteredBookings.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-10 text-center text-[#7C8FAC]">
                                                No bookings found matching the selected filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredBookings.map(booking => {
                                            const isActive = isActiveBooking(booking);
                                            return (
                                                <tr key={booking.id} className="hover:bg-[#F8FAFC] transition-colors">
                                                    <td className="px-5 py-4 font-mono font-bold text-primary">{booking.booking_id}</td>
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-100 to-indigo-200 text-indigo-700 font-bold flex items-center justify-center text-[10px]">
                                                                {(booking.user_name || 'U').charAt(0).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <div className="font-bold text-[#2A3547]">{booking.user_name}</div>
                                                                <div className="text-[11px] text-[#7C8FAC]">{booking.user_phone}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 font-semibold text-[#2A3547]">{booking.bike_name}</td>
                                                    <td className="px-5 py-4">
                                                        <div className="text-[#2A3547] font-medium">{booking.pickup_date}</div>
                                                        <div className="text-[11px] text-[#7C8FAC]">{booking.pickup_time}</div>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <div className="text-[#2A3547] font-medium">{booking.drop_date}</div>
                                                        <div className="text-[11px] text-[#7C8FAC]">{booking.drop_time}</div>
                                                    </td>
                                                    <td className="px-5 py-4 font-extrabold text-primary text-sm">₹{(booking.total_fare || 0).toFixed(2)}</td>
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`inline-flex px-2.5 py-1 text-[10px] font-bold rounded-full ${booking.payment_status?.toLowerCase() === 'paid'
                                                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/60'
                                                                : 'bg-amber-50 text-amber-600 border border-amber-200/60'
                                                                }`}>
                                                                {booking.payment_status || 'Pending'}
                                                            </span>
                                                            {booking.payment_status?.toLowerCase() !== 'paid' && (
                                                                <button
                                                                    onClick={() => handleMarkPaid(booking.id)}
                                                                    className="text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-full transition shadow-xs"
                                                                    title="Mark as Cash Collected/Paid"
                                                                >
                                                                    Mark Paid
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <span className={`px-2.5 py-1 inline-flex text-[10px] font-bold rounded-full ${isActive ? 'bg-cyan-50 text-cyan-600 border border-cyan-200/60' : 'bg-slate-100 text-slate-600'
                                                            }`}>
                                                            {isActive ? 'Active' : 'Completed'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default BookingManagementPanel;

