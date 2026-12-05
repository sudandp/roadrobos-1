import React, { useState, useEffect } from 'react';
import { supabase } from '../src/supabaseClient';
import api from '../src/api';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';
import {
    PageHeader, Panel, StatCard, Badge, Avatar, EmptyState, LoadingState, Button, Segmented, Modal, Field, textareaCls, table, formatINR, formatDate,
    RupeeGlyph, ClockGlyph, BoltGlyph, CheckGlyph, DownloadGlyph, CalendarGlyph,
} from './admin/ui';
import { isPaidStatus, normaliseBooking, bookingWindow, type AdminBooking } from './admin/bookingUtils';
import KycModal from './admin/KycModal';

interface BookingManagementPanelProps {
    initialFilter?: 'all' | 'active' | 'completed' | 'cancelled';
    initialPaymentFilter?: 'all' | 'paid' | 'pending';
}

const BookingManagementPanel: React.FC<BookingManagementPanelProps> = ({ initialFilter = 'all', initialPaymentFilter = 'all' }) => {
    const [bookings, setBookings] = useState<AdminBooking[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>(initialFilter);
    const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending'>(initialPaymentFilter);
    const [query, setQuery] = useState('');
    const [markingId, setMarkingId] = useState<string | null>(null);
    const [action, setAction] = useState<{ booking: AdminBooking; to: StatusAction } | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [kycFor, setKycFor] = useState<AdminBooking | null>(null);

    // Defaults to the current month
    const [dateParams, setDateParams] = useState<FilterParams>(() => {
        const today = new Date();
        return { year: today.getFullYear(), month: today.getMonth() + 1 };
    });

    useEffect(() => {
        fetchBookings();
    }, [dateParams]);

    const fetchBookings = async () => {
        try {
            setLoading(true);
            let q = supabase.from('bookings').select('*').order('created_at', { ascending: false });

            if (dateParams.startDate && dateParams.endDate) {
                q = q.gte('created_at', `${dateParams.startDate} 00:00:00`).lte('created_at', `${dateParams.endDate} 23:59:59`);
            } else if (dateParams.year && dateParams.month && dateParams.day) {
                const dateStr = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-${String(dateParams.day).padStart(2, '0')}`;
                q = q.gte('created_at', `${dateStr} 00:00:00`).lte('created_at', `${dateStr} 23:59:59`);
            } else if (dateParams.year && dateParams.month) {
                const start = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-01`;
                const lastDay = new Date(dateParams.year, dateParams.month, 0).getDate();
                const end = `${dateParams.year}-${String(dateParams.month).padStart(2, '0')}-${lastDay}`;
                q = q.gte('created_at', `${start} 00:00:00`).lte('created_at', `${end} 23:59:59`);
            }

            const { data, error } = await q;
            if (error) throw error;
            setBookings((data || []).map(normaliseBooking));
        } catch (error) {
            console.error('Error fetching bookings:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleMarkPaid = async (bookingId: string) => {
        if (!window.confirm('Mark this booking as paid in cash?')) return;
        setMarkingId(bookingId);
        try {
            await api.booking.updatePaymentStatus(bookingId, 'completed', 'CASH');
            setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, payment_status: 'completed', payment_mode: 'CASH' } : b));
        } catch (error) {
            console.error('Error updating payment:', error);
            alert('Failed to update payment status.');
        } finally {
            setMarkingId(null);
        }
    };

    const isActiveBooking = (booking: AdminBooking) => {
        const { end } = bookingWindow(booking);
        return !!end && end >= new Date();
    };
    const isCancelled = (b: AdminBooking) => (b.status || '').toLowerCase() === 'cancelled';
    const st = (b: AdminBooking) => (b.status || '').toLowerCase();

    const applyStatus = (b: AdminBooking, to: StatusAction, refundDue: boolean) => {
        setBookings(prev => prev.map(x => x.id === b.id ? { ...x, status: to } : x));
        setNotice(to === 'cancelled'
            ? `Booking ${b.booking_id} cancelled. The unit is free to book again.${refundDue ? ` It was paid online: refund ${formatINR(b.total_fare)} to the customer from the Razorpay dashboard.` : ''}`
            : to === 'started' ? `Booking ${b.booking_id} handed over. The unit is on rent until marked returned.`
            : `Booking ${b.booking_id} returned. The unit is free to book again.`);
    };

    // Hand over / return / cancel buttons for one booking
    const actionButtons = (b: AdminBooking) => {
        const s = st(b);
        if (!b.booking_id) return null;
        return (
            <>
                {b.rider_info_id && <Button size="sm" variant="ghost" onClick={() => setKycFor(b)} title="ID and documents">Documents</Button>}
                {(s === 'pending' || s === 'accepted') && <Button size="sm" variant="secondary" onClick={() => setAction({ booking: b, to: 'started' })} title="Customer collected the bike">Hand over</Button>}
                {s === 'started' && <Button size="sm" onClick={() => setAction({ booking: b, to: 'completed' })} title="Customer returned the bike">Mark returned</Button>}
                {(s === 'pending' || s === 'accepted') && <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setAction({ booking: b, to: 'cancelled' })}>Cancel</Button>}
            </>
        );
    };

    const searched = bookings.filter(b => !query || `${b.booking_id} ${b.user_name} ${b.user_phone} ${b.bike_name}`.toLowerCase().includes(query.toLowerCase()));
    const filteredBookings = searched.filter(b => {
        if (filter === 'active' && (!isActiveBooking(b) || isCancelled(b))) return false;
        if (filter === 'completed' && (isActiveBooking(b) || isCancelled(b))) return false;
        if (filter === 'cancelled' && !isCancelled(b)) return false;
        if (paymentFilter === 'paid' && !isPaidStatus(b.payment_status)) return false;
        if (paymentFilter === 'pending' && isPaidStatus(b.payment_status)) return false;
        return true;
    });

    const activeBookings = bookings.filter(b => isActiveBooking(b) && !isCancelled(b));
    const completedBookings = bookings.filter(b => !isActiveBooking(b) && !isCancelled(b));
    const cancelledBookings = bookings.filter(isCancelled);
    const totalRevenue = bookings.filter(b => isPaidStatus(b.payment_status)).reduce((sum, b) => sum + (b.total_fare || 0), 0);
    const pending = bookings.filter(b => !isPaidStatus(b.payment_status) && !isCancelled(b));
    const pendingRevenue = pending.reduce((sum, b) => sum + (b.total_fare || 0), 0);

    const handleExport = () => {
        const headers = ['Booking ID', 'Customer', 'Email', 'Phone', 'Bike', 'Pickup', 'Drop-off', 'Hub', 'Amount', 'Payment Mode', 'Payment Status'];
        const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [headers.join(','), ...filteredBookings.map(b => [
            b.booking_id, b.user_name, b.user_email, b.user_phone, b.bike_name,
            `${b.pickup_date} ${b.pickup_time}`, `${b.drop_date} ${b.drop_time}`, b.pickup_location,
            b.total_fare, b.payment_mode, isPaidStatus(b.payment_status) ? 'Paid' : (b.payment_status || 'Pending'),
        ].map(esc).join(','))].join('\n');

        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `bookings-${filter}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const statusBadge = (b: AdminBooking) => isCancelled(b) ? <Badge tone="danger">Cancelled</Badge>
        : st(b) === 'started' ? <Badge tone={isActiveBooking(b) ? 'brand' : 'warning'}>{isActiveBooking(b) ? 'On rent' : 'Overdue return'}</Badge>
        : st(b) === 'completed' ? <Badge tone="success">Returned</Badge>
        : isActiveBooking(b) ? <Badge tone="info">Upcoming</Badge> : <Badge tone="neutral">Ended · not marked</Badge>;

    return (
        <div>
            <PageHeader
                title="Bookings"
                description="Every rental, its schedule and payment state."
                actions={<>
                    <DateRangeFilter onFilterChange={setDateParams} initialFilterType="month" />
                    <Button variant="secondary" icon={<DownloadGlyph />} onClick={handleExport} disabled={filteredBookings.length === 0}>Export CSV</Button>
                </>}
            />

            {notice && (
                <div className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
                    <p className="flex-1">{notice}</p>
                    <button type="button" className="text-emerald-700 font-medium hover:underline" onClick={() => setNotice(null)}>Dismiss</button>
                </div>
            )}

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <StatCard label="Collected" value={formatINR(totalRevenue)} hint="Paid bookings in this period" icon={<RupeeGlyph />} tone="success" onClick={() => setPaymentFilter('paid')} />
                <StatCard label="Outstanding" value={formatINR(pendingRevenue)} hint={`${pending.length} unpaid bookings`} icon={<ClockGlyph />} tone="danger" onClick={() => setPaymentFilter('pending')} />
                <StatCard label="Upcoming / active" value={activeBookings.length} hint="Drop-off still ahead" icon={<BoltGlyph />} tone="info" onClick={() => setFilter('active')} />
                <StatCard label="Completed" value={completedBookings.length} hint="Drop-off time has passed" icon={<CheckGlyph />} tone="neutral" onClick={() => setFilter('completed')} />
            </div>

            <Panel>
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 px-5 sm:px-6 py-4">
                    <div className="flex flex-wrap gap-2">
                        <Segmented
                            value={filter}
                            onChange={setFilter}
                            options={[
                                { value: 'all', label: 'All', count: bookings.length },
                                { value: 'active', label: 'Active', count: activeBookings.length },
                                { value: 'completed', label: 'Completed', count: completedBookings.length },
                                { value: 'cancelled', label: 'Cancelled', count: cancelledBookings.length },
                            ]}
                        />
                        <Segmented
                            value={paymentFilter}
                            onChange={setPaymentFilter}
                            options={[{ value: 'all', label: 'Any payment' }, { value: 'paid', label: 'Paid' }, { value: 'pending', label: 'Unpaid' }]}
                        />
                    </div>
                    <div className="relative w-full xl:w-72">
                        <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                        <input
                            type="search"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search ID, name, phone, bike…"
                            aria-label="Search bookings"
                            className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-200 bg-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                        />
                    </div>
                </div>

                {loading ? (
                    <LoadingState label="Loading bookings…" />
                ) : filteredBookings.length === 0 ? (
                    <EmptyState
                        icon={<CalendarGlyph />}
                        title={bookings.length ? 'No bookings match these filters' : 'No bookings in this period'}
                        description={bookings.length ? 'Try clearing the search or switching filters.' : 'Pick a different month or date range above.'}
                        action={bookings.length > 0 && <Button variant="secondary" size="sm" onClick={() => { setFilter('all'); setPaymentFilter('all'); setQuery(''); }}>Clear filters</Button>}
                    />
                ) : (
                    <>
                        {/* Mobile */}
                        <ul className="md:hidden divide-y divide-slate-100 border-t border-slate-100">
                            {filteredBookings.map(b => (
                                <li key={b.id} className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Avatar name={b.user_name} size="sm" />
                                            <div className="min-w-0">
                                                <p className="font-semibold text-slate-900 truncate">{b.user_name}</p>
                                                <p className="text-xs text-slate-500 font-mono">{b.booking_id}</p>
                                            </div>
                                        </div>
                                        <p className="font-semibold text-slate-900 tabular-nums">{formatINR(b.total_fare)}</p>
                                    </div>
                                    <p className="text-[13px] text-slate-600">{b.bike_name} · {formatDate(b.pickup_date)} → {formatDate(b.drop_date)}{b.pickup_location ? ` · ${b.pickup_location}` : ''}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {statusBadge(b)}
                                        <Badge tone={isPaidStatus(b.payment_status) ? 'success' : 'warning'}>{isPaidStatus(b.payment_status) ? 'Paid' : 'Unpaid'}</Badge>
                                        {!isPaidStatus(b.payment_status) && !isCancelled(b) && (
                                            <Button size="sm" variant="secondary" className="ml-auto" disabled={markingId === b.id} onClick={() => handleMarkPaid(b.id)}>Mark paid</Button>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">{actionButtons(b)}</div>
                                </li>
                            ))}
                        </ul>

                        {/* Desktop */}
                        <div className={`hidden md:block ${table.wrap}`}>
                            <table className={table.table}>
                                <thead className={table.thead}>
                                    <tr>
                                        <th className={table.th}>Booking</th>
                                        <th className={table.th}>Customer</th>
                                        <th className={table.th}>Bike</th>
                                        <th className={table.th}>Pickup</th>
                                        <th className={table.th}>Drop-off</th>
                                        <th className={`${table.th} text-right`}>Amount</th>
                                        <th className={table.th}>Payment</th>
                                        <th className={table.th}>Status</th>
                                        <th className={table.th}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={table.tbody}>
                                    {filteredBookings.map(b => (
                                        <tr key={b.id} className={table.tr}>
                                            <td className={`${table.td} font-mono text-xs font-medium text-slate-900 whitespace-nowrap`}>{b.booking_id || b.id.slice(0, 8)}</td>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <Avatar name={b.user_name} size="sm" />
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-slate-900 whitespace-nowrap">{b.user_name}</p>
                                                        <p className="text-xs text-slate-500">{b.user_phone}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className={table.td}>
                                                <p className="text-slate-900">{b.bike_name}</p>
                                                {b.pickup_location && <p className="text-xs text-slate-500">{b.pickup_location}</p>}
                                            </td>
                                            <td className={`${table.td} whitespace-nowrap`}>
                                                <p className="text-slate-900">{formatDate(b.pickup_date)}</p>
                                                <p className="text-xs text-slate-500">{b.pickup_time}</p>
                                            </td>
                                            <td className={`${table.td} whitespace-nowrap`}>
                                                <p className="text-slate-900">{formatDate(b.drop_date)}</p>
                                                <p className="text-xs text-slate-500">{b.drop_time}</p>
                                            </td>
                                            <td className={`${table.td} text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap`}>{formatINR(b.total_fare)}</td>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-2">
                                                    <Badge tone={isPaidStatus(b.payment_status) ? 'success' : 'warning'}>{isPaidStatus(b.payment_status) ? 'Paid' : 'Unpaid'}</Badge>
                                                    {b.payment_mode && <span className="text-xs text-slate-400 uppercase">{b.payment_mode}</span>}
                                                    {!isPaidStatus(b.payment_status) && !isCancelled(b) && (
                                                        <Button size="sm" variant="secondary" disabled={markingId === b.id} onClick={() => handleMarkPaid(b.id)} title="Record a cash payment">
                                                            {markingId === b.id ? 'Saving…' : 'Mark paid'}
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={table.td}>{statusBadge(b)}</td>
                                            <td className={table.td}><div className="flex items-center gap-1.5 whitespace-nowrap">{actionButtons(b)}</div></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-5 sm:px-6 py-3 border-t border-slate-100 text-xs text-slate-500">Showing {filteredBookings.length} of {bookings.length} bookings</div>
                    </>
                )}
            </Panel>
            {kycFor && kycFor.rider_info_id && <KycModal riderInfoId={kycFor.rider_info_id} bookingRef={kycFor.booking_id} customer={kycFor.user_name} onClose={() => setKycFor(null)} />}
            {action && <StatusModal booking={action.booking} to={action.to} onClose={() => setAction(null)} onDone={applyStatus} />}
        </div>
    );
};

type StatusAction = 'started' | 'completed' | 'cancelled';

const ACTION_TEXT: Record<StatusAction, { title: string; desc: string; button: string; noteLabel: string; placeholder: string }> = {
    started: { title: 'Hand over bike', desc: 'The customer has collected the bike. It stays on rent (not bookable) until you mark it returned.', button: 'Confirm hand-over', noteLabel: 'Note (optional)', placeholder: 'e.g. Registration KA01AB1234, battery 100%, ID checked' },
    completed: { title: 'Mark returned', desc: 'The customer has returned the bike. The unit becomes free to book again right away.', button: 'Confirm return', noteLabel: 'Condition / note (optional)', placeholder: 'e.g. Returned OK, no damage' },
    cancelled: { title: 'Cancel booking', desc: 'The booking is cancelled and the unit is free to book again. This cannot be undone.', button: 'Cancel booking', noteLabel: 'Reason (required)', placeholder: 'e.g. Customer called to cancel' },
};

const StatusModal: React.FC<{ booking: AdminBooking; to: StatusAction; onClose: () => void; onDone: (b: AdminBooking, to: StatusAction, refundDue: boolean) => void }> = ({ booking, to, onClose, onDone }) => {
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const t = ACTION_TEXT[to];
    const paidOnline = to === 'cancelled' && isPaidStatus(booking.payment_status) && (booking.payment_mode || '').toUpperCase() === 'ONLINE';

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (to === 'cancelled' && !note.trim()) { setError('Give a reason for cancelling.'); return; }
        setSaving(true); setError(null);
        try {
            const r = await api.admin.setBookingStatus(booking.booking_id, to, note.trim());
            onDone(booking, to, !!r?.refund_due);
            onClose();
        } catch (err: any) {
            setError(err?.message || 'Could not update the booking');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal as="form" title={`${t.title} · ${booking.booking_id}`} description={t.desc} onClose={onClose} onSubmit={submit}
            footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Back</Button><Button type="submit" variant={to === 'cancelled' ? 'danger' : 'brand'} disabled={saving}>{saving ? 'Saving…' : t.button}</Button></>}>
            <div className="space-y-4">
                <p className="text-sm text-slate-700"><span className="font-semibold">{booking.user_name}</span> · {booking.bike_name} · {formatDate(booking.pickup_date)} {booking.pickup_time} → {formatDate(booking.drop_date)} {booking.drop_time}</p>
                {paidOnline && <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">Paid online ({formatINR(booking.total_fare)}). After cancelling, issue the refund from the Razorpay dashboard.</p>}
                <Field label={t.noteLabel} htmlFor="status-note">
                    <textarea id="status-note" rows={3} value={note} onChange={e => setNote(e.target.value)} className={textareaCls} placeholder={t.placeholder} maxLength={500} autoFocus={to === 'cancelled'} />
                </Field>
                {error && <p className="text-sm text-rose-600">{error}</p>}
            </div>
        </Modal>
    );
};

export default BookingManagementPanel;
