import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Bike, FleetEvent, PickupLocation } from '../../types';
import api from '../../src/api';
import { supabase } from '../../src/supabaseClient';
import {
    PageHeader, Panel, StatCard, Badge, EmptyState, LoadingState, Button, Segmented, table, inputCls, formatINR, type Tone,
    ClockGlyph, BoltGlyph, CheckGlyph, DownloadGlyph, WrenchGlyph, CalendarGlyph, RefreshGlyph,
} from './ui';

// Every change to the fleet, written by the database itself: units added or removed,
// bookings created / handed over / returned / cancelled, payments, repairs.

const EVENTS: Record<string, { label: string; tone: Tone }> = {
    units_changed: { label: 'Units changed', tone: 'neutral' },
    booking_created: { label: 'Booked', tone: 'info' },
    booking_started: { label: 'Handed over', tone: 'brand' },
    booking_returned: { label: 'Returned', tone: 'success' },
    booking_cancelled: { label: 'Cancelled', tone: 'danger' },
    booking_status_changed: { label: 'Status changed', tone: 'neutral' },
    booking_changed: { label: 'Booking edited', tone: 'neutral' },
    payment_updated: { label: 'Payment', tone: 'success' },
    repair_opened: { label: 'Sent to repair', tone: 'warning' },
    repair_closed: { label: 'Repair fixed', tone: 'success' },
    document_viewed: { label: 'Document opened', tone: 'info' },
    id_number_viewed: { label: 'ID number viewed', tone: 'warning' },
    documents_encrypted: { label: 'Documents encrypted', tone: 'success' },
    staff_added: { label: 'Staff added', tone: 'brand' },
    staff_role_changed: { label: 'Staff role changed', tone: 'warning' },
    staff_removed: { label: 'Staff removed', tone: 'danger' },
};

type Kind = 'all' | 'booking' | 'repair' | 'units' | 'payment';
const KIND_PREFIX: Record<Kind, string | undefined> = { all: undefined, booking: 'booking_', repair: 'repair_', units: 'units_', payment: 'payment_' };
type Range = '1' | '7' | '30' | '90' | '365';

const describe = (e: FleetEvent): string => {
    const d = e.details || {};
    switch (e.event) {
        case 'units_changed': return `${d.from ?? 0} → ${d.to ?? 0} units`;
        case 'booking_created': return [d.customer, `${d.pickup} → ${d.drop}`, d.payment_mode, d.amount != null ? formatINR(Number(d.amount)) : ''].filter(Boolean).join(' · ');
        case 'booking_started':
        case 'booking_returned':
        case 'booking_cancelled':
        case 'booking_status_changed':
            return [d.customer, `${d.from} → ${d.to}`, d.note ? `“${d.note}”` : ''].filter(Boolean).join(' · ');
        case 'payment_updated': return [d.customer, `${d.from ?? '—'} → ${d.to ?? '—'}`, d.payment_mode].filter(Boolean).join(' · ');
        case 'booking_changed': return [d.customer, `was ${d.old_pickup} → ${d.old_drop}`, `now ${d.pickup} → ${d.drop}`].filter(Boolean).join(' · ');
        case 'repair_opened': return [d.reason, d.notes, d.expected_back ? `back by ${d.expected_back}` : ''].filter(Boolean).join(' · ');
        case 'document_viewed': return `${String(d.kind || 'document').replace(/-/g, ' ')} opened`;
        case 'id_number_viewed': return `${d.id_type || 'ID'} number shown`;
        case 'documents_encrypted': return `${d.files ?? 0} old files, ${d.id_numbers ?? 0} ID numbers, ${d.booking_attempts ?? 0} booking attempts encrypted`;
        case 'staff_added': return `${d.email} as ${d.role}`;
        case 'staff_role_changed': return `${d.email}: ${d.from} → ${d.to}`;
        case 'staff_removed': return `${d.email} (was ${d.role})`;
        case 'repair_closed': return [d.reason, d.note ? `“${d.note}”` : '', d.days != null ? `${d.days} day${d.days === 1 ? '' : 's'} in repair` : ''].filter(Boolean).join(' · ');
        default: return Object.entries(d).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
    }
};

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

const FleetHistoryPanel: React.FC<{ bikes: Bike[]; locations: PickupLocation[] }> = ({ bikes, locations }) => {
    const [events, setEvents] = useState<FleetEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [range, setRange] = useState<Range>('30');
    const [kind, setKind] = useState<Kind>('all');
    const [bikeId, setBikeId] = useState('');
    const [locationId, setLocationId] = useState('');
    const [query, setQuery] = useState('');

    const load = useCallback(async () => {
        try {
            const from = new Date(Date.now() - Number(range) * 86_400_000).toISOString();
            const rows = await api.admin.getFleetEvents({
                from, event: KIND_PREFIX[kind],
                bikeId: bikeId ? Number(bikeId) : undefined,
                locationId: locationId ? Number(locationId) : undefined,
                limit: 2000,
            });
            setEvents(rows); setError(null);
        } catch (e: any) {
            setError(e?.message || 'Could not load the fleet history');
        } finally {
            setLoading(false);
        }
    }, [range, kind, bikeId, locationId]);

    useEffect(() => {
        setLoading(true);
        load();
        const channel = supabase
            .channel('admin-fleet-history')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fleet_events' }, () => load())
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [load]);

    const bikeName = (id: number | null) => (id == null ? '—' : bikes.find(b => b.id === id)?.name || `Model ${id}`);
    const hubName = (id: number | null) => (id == null ? '—' : locations.find(l => l.id === id)?.name || `Hub ${id}`);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return events;
        return events.filter(e => `${e.booking_ref ?? ''} ${bikeName(e.bike_id)} ${hubName(e.location_id)} ${e.actor} ${describe(e)} ${EVENTS[e.event]?.label ?? e.event}`.toLowerCase().includes(q));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [events, query, bikes, locations]);

    const count = (ev: string) => events.filter(e => e.event === ev).length;
    const repairUnits = events.filter(e => e.event === 'repair_opened').reduce((a, e) => a + (e.quantity || 0), 0);

    const exportCsv = () => {
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const head = ['Time', 'Event', 'Model', 'Hub', 'Booking', 'Qty', 'By', 'Details'];
        const lines = visible.map(e => [when(e.at), EVENTS[e.event]?.label ?? e.event, bikeName(e.bike_id), hubName(e.location_id), e.booking_ref, e.quantity, e.actor, describe(e)].map(esc).join(','));
        const url = URL.createObjectURL(new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url; a.download = `fleet-history-${range}d.csv`;
        document.body.appendChild(a); a.click(); a.remove();
        URL.revokeObjectURL(url);
    };

    const selectCls = `${inputCls} w-auto min-w-[150px]`;

    return (
        <div>
            <PageHeader
                title="Fleet history"
                description="Every change to the rental fleet, recorded automatically: units, bookings, hand-overs, returns, cancellations, payments and repairs, with who did it."
                actions={<>
                    <Button variant="secondary" icon={<RefreshGlyph />} onClick={() => { setLoading(true); load(); }}>Refresh</Button>
                    <Button variant="secondary" icon={<DownloadGlyph />} onClick={exportCsv} disabled={visible.length === 0}>Export CSV</Button>
                </>}
            />

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <StatCard label="Bookings" value={count('booking_created')} hint={`${count('booking_cancelled')} cancelled in this period`} icon={<CalendarGlyph />} tone="info" onClick={() => setKind('booking')} />
                <StatCard label="Handed over" value={count('booking_started')} hint={`${count('booking_returned')} returned`} icon={<BoltGlyph />} tone="brand" onClick={() => setKind('booking')} />
                <StatCard label="Sent to repair" value={repairUnits} hint={`${count('repair_closed')} repairs fixed`} icon={<WrenchGlyph />} tone="warning" onClick={() => setKind('repair')} />
                <StatCard label="Changes logged" value={events.length} hint="All events in this period" icon={<ClockGlyph />} tone="neutral" onClick={() => setKind('all')} />
            </div>

            <Panel>
                <div className="flex flex-col gap-3 px-5 sm:px-6 py-4">
                    <div className="flex flex-wrap gap-2">
                        <Segmented value={range} onChange={setRange} options={[{ value: '1', label: '24 h' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '1 year' }]} />
                        <Segmented value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'booking', label: 'Bookings' }, { value: 'repair', label: 'Repairs' }, { value: 'units', label: 'Units' }, { value: 'payment', label: 'Payments' }]} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <select aria-label="Model" value={bikeId} onChange={e => setBikeId(e.target.value)} className={selectCls}>
                            <option value="">All models</option>
                            {[...bikes].sort((a, b) => a.name.localeCompare(b.name)).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                        <select aria-label="Hub" value={locationId} onChange={e => setLocationId(e.target.value)} className={selectCls}>
                            <option value="">All hubs</option>
                            {locations.filter(l => typeof l.id === 'number').map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </select>
                        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search booking ID, customer, staff…" aria-label="Search history" className={`${inputCls} flex-1 min-w-[200px]`} />
                    </div>
                </div>

                {error && <p className="px-6 pb-4 text-sm text-rose-600">{error}</p>}

                {loading ? <LoadingState label="Loading history…" /> : visible.length === 0 ? (
                    <EmptyState icon={<CheckGlyph />} title="Nothing recorded for these filters" description="Changes appear here as soon as they happen. Try a longer period or clear the filters." />
                ) : (
                    <>
                        {/* Mobile */}
                        <ul className="md:hidden divide-y divide-slate-100 border-t border-slate-100">
                            {visible.map(e => (
                                <li key={e.id} className="p-4 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Badge tone={EVENTS[e.event]?.tone ?? 'neutral'}>{EVENTS[e.event]?.label ?? e.event}</Badge>
                                        <span className="text-xs text-slate-400">{when(e.at)}</span>
                                    </div>
                                    <p className="text-sm font-medium text-slate-900">{bikeName(e.bike_id)} · {hubName(e.location_id)}{e.quantity != null && e.event !== 'booking_created' ? ` · ${e.quantity > 0 && e.event === 'units_changed' ? '+' : ''}${e.quantity}` : ''}</p>
                                    <p className="text-[13px] text-slate-600">{e.booking_ref && <span className="font-mono text-xs mr-1">{e.booking_ref}</span>}{describe(e)}</p>
                                    <p className="text-xs text-slate-400">by {e.actor}</p>
                                </li>
                            ))}
                        </ul>

                        {/* Desktop */}
                        <div className={`hidden md:block ${table.wrap}`}>
                            <table className={table.table}>
                                <thead className={table.thead}>
                                    <tr>
                                        <th className={table.th}>Time</th>
                                        <th className={table.th}>Event</th>
                                        <th className={table.th}>Model</th>
                                        <th className={table.th}>Hub</th>
                                        <th className={table.th}>Booking</th>
                                        <th className={`${table.th} text-right`}>Qty</th>
                                        <th className={table.th}>Details</th>
                                        <th className={table.th}>By</th>
                                    </tr>
                                </thead>
                                <tbody className={table.tbody}>
                                    {visible.map(e => (
                                        <tr key={e.id} className={table.tr}>
                                            <td className={`${table.td} whitespace-nowrap text-xs text-slate-500`}>{when(e.at)}</td>
                                            <td className={table.td}><Badge tone={EVENTS[e.event]?.tone ?? 'neutral'}>{EVENTS[e.event]?.label ?? e.event}</Badge></td>
                                            <td className={`${table.td} font-medium text-slate-900 whitespace-nowrap`}>{bikeName(e.bike_id)}</td>
                                            <td className={`${table.td} whitespace-nowrap`}>{hubName(e.location_id)}</td>
                                            <td className={`${table.td} font-mono text-xs whitespace-nowrap`}>{e.booking_ref || '—'}</td>
                                            <td className={`${table.td} text-right tabular-nums`}>{e.quantity == null ? '—' : `${e.event === 'units_changed' && e.quantity > 0 ? '+' : ''}${e.quantity}`}</td>
                                            <td className={`${table.td} text-[13px] text-slate-600 max-w-[420px]`}>{describe(e)}</td>
                                            <td className={`${table.td} text-xs text-slate-500 whitespace-nowrap`}>{e.actor}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-5 sm:px-6 py-3 border-t border-slate-100 text-xs text-slate-500">
                            Showing {visible.length} of {events.length} changes{events.length >= 2000 ? ' (latest 2000; pick a shorter period to see older ones)' : ''}
                        </div>
                    </>
                )}
            </Panel>
        </div>
    );
};

export default FleetHistoryPanel;
