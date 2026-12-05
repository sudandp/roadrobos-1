import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Bike, BikeRepair, HubAvailability, PickupLocation } from '../../types';
import api from '../../src/api';
import { supabase } from '../../src/supabaseClient';
import { Modal, Button, Field, Panel, PanelHeader, Badge, inputCls, textareaCls, table, formatDate } from './ui';

// Units per pickup hub and their live availability (admin Bike Fleet page).

export interface UpcomingBooking {
    booking_id: string;
    bike_id: number;
    pickup_location_id: number | null;
    pickup_location: unknown;
    pickup_date: string;
    pickup_time: string;
    drop_date: string;
    drop_time: string;
    user_name: string | null;
    user_phone: string | null;
    status: string;
    payment_mode: string | null;
}

const localTs = (d: string, t: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    if (!m) return NaN;
    const tm = /^(\d{1,2}):(\d{2})/.exec(t || '') || ['', '0', '0'];
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(tm[1]), Number(tm[2])).getTime();
};

const short = (d: string, t: string) => {
    const ts = localTs(d, t);
    if (Number.isNaN(ts)) return `${d} ${t}`;
    return new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
};

/** Hub stock, live availability and upcoming bookings; reloads on any booking or stock change. */
export function useHubFleet() {
    const [stock, setStock] = useState<Record<number, Record<number, number>>>({});
    const [live, setLive] = useState<HubAvailability[]>([]);
    const [bookings, setBookings] = useState<UpcomingBooking[]>([]);
    const [repairs, setRepairs] = useState<BikeRepair[]>([]);
    const [error, setError] = useState<string | null>(null);

    const reload = useCallback(async () => {
        try {
            const [s, l, b, r] = await Promise.all([api.admin.getHubStock(), api.admin.getHubAvailability(), api.admin.getUpcomingBookings(), api.admin.getRepairs()]);
            setStock(s); setLive(l); setBookings(b as UpcomingBooking[]); setRepairs(r); setError(null);
        } catch (e: any) {
            setError(e?.message || 'Could not load hub availability');
        }
    }, []);

    useEffect(() => {
        reload();
        const channel = supabase
            .channel('admin-hub-fleet')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => reload())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => reload())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bike_repairs' }, () => reload())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bike_hub_stock' }, () => reload())
            .subscribe();
        const timer = setInterval(reload, 60_000); // "on rent now" changes with the clock too
        return () => { supabase.removeChannel(channel); clearInterval(timer); };
    }, [reload]);

    const totals = useMemo(() => live.reduce((a, r) => ({ units: a.units + r.units, onRent: a.onRent + r.onRent, inRepair: a.inRepair + r.inRepair, free: a.free + r.free }), { units: 0, onRent: 0, inRepair: 0, free: 0 }), [live]);

    return { stock, live, bookings, repairs, totals, error, reload };
}

/** Edit how many units of one model each hub has. */
export const HubStockModal: React.FC<{
    bike: Bike;
    locations: PickupLocation[];
    current: Record<number, number>;
    onClose: () => void;
    onSaved: () => void;
}> = ({ bike, locations, current, onClose, onSaved }) => {
    const hubs = locations.filter(l => typeof l.id === 'number');
    const [counts, setCounts] = useState<Record<number, string>>(
        () => Object.fromEntries(hubs.map(h => [h.id!, String(current[h.id!] ?? 0)]))
    );
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const total = Object.values(counts).reduce((a, v) => a + (Math.max(0, Math.floor(Number(v))) || 0), 0);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true); setError(null);
        try {
            await api.admin.setHubStock(bike.id, Object.fromEntries(Object.entries(counts).map(([k, v]) => [Number(k), Math.max(0, Math.floor(Number(v))) || 0])));
            onSaved();
            onClose();
        } catch (err: any) {
            setError(err?.message || 'Could not save');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            as="form"
            title={`Units per hub · ${bike.name}`}
            description="How many of this model each pickup hub has. Customers can book only as many as are free at their hub for their dates."
            onClose={onClose}
            onSubmit={save}
            footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save units'}</Button></>}
        >
            {hubs.length === 0 ? <p className="text-sm text-slate-500">Add a pickup hub first.</p> : (
                <div className="space-y-3">
                    {hubs.map(h => (
                        <Field key={h.id} label={`${h.name}${h.status === 'unavailable' ? ' (closed)' : ''}`} htmlFor={`hub-units-${h.id}`}>
                            <input id={`hub-units-${h.id}`} type="number" min={0} max={10000} step={1} inputMode="numeric"
                                value={counts[h.id!]} onChange={e => setCounts(c => ({ ...c, [h.id!]: e.target.value }))} className={inputCls} />
                        </Field>
                    ))}
                    <p className="text-sm font-semibold text-slate-700 pt-1">Total units: {total}</p>
                    {error && <p className="text-sm text-rose-600">{error}</p>}
                </div>
            )}
        </Modal>
    );
};

/** Per hub: each model's units, on rent now, free now, and its upcoming bookings in order. */
export const HubAvailabilityPanel: React.FC<{
    bikes: Bike[];
    locations: PickupLocation[];
    live: HubAvailability[];
    bookings: UpcomingBooking[];
    repairs: BikeRepair[];
    error: string | null;
    onChanged: () => void;
}> = ({ bikes, locations, live, bookings, repairs, error, onChanged }) => {
    const [repairFor, setRepairFor] = useState<HubAvailability | null>(null);
    const [fixing, setFixing] = useState<BikeRepair | null>(null);
    const now = Date.now();
    const bikeName = (id: number) => bikes.find(b => b.id === id)?.name || `Model ${id}`;
    const upcoming = bookings.filter(b => b.status === 'started' || localTs(b.drop_date, b.drop_time) > now);
    const hubs = locations.filter(l => live.some(r => r.locationId === l.id));
    const hubName = (id: number) => locations.find(l => l.id === id)?.name || `Hub ${id}`;

    return (
        <Panel className="mt-6">
            <PanelHeader title="Availability by hub" description="Live count of free units right now, units in repair, and every upcoming booking per model and hub." />
            {repairs.length > 0 && (
                <div className="px-6 pb-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 mb-2">In repair now ({repairs.reduce((a, r) => a + r.units, 0)} units)</p>
                    <ul className="divide-y divide-amber-100 rounded-xl border border-amber-200 bg-amber-50/50">
                        {repairs.map(r => (
                            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                                <span className="font-semibold text-slate-900">{r.units} × {bikeName(r.bike_id)}</span>
                                <span className="text-slate-500">{hubName(r.location_id)}</span>
                                <span className="text-slate-700">· {r.reason}</span>
                                <span className="text-xs text-slate-400">since {formatDate(r.opened_at)}{r.expected_back ? ` · back by ${formatDate(r.expected_back)}` : ''}{r.opened_by ? ` · ${r.opened_by}` : ''}</span>
                                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setFixing(r)}>Mark fixed</Button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {error && <p className="px-6 pb-4 text-sm text-rose-600">{error}</p>}
            {hubs.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-slate-500">No hub units entered yet. Use “Units per hub” on a model to add them.</p>
            ) : hubs.map(hub => (
                <div key={hub.id} className="border-t border-slate-100">
                    <div className="px-6 py-3 bg-slate-50/60 flex items-center gap-2">
                        <p className="font-semibold text-slate-900">{hub.name}</p>
                        {hub.status === 'unavailable' && <Badge tone="neutral">Closed</Badge>}
                    </div>
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={table.thead}>
                                <tr>
                                    <th className={table.th}>Model</th>
                                    <th className={`${table.th} text-right`}>Units</th>
                                    <th className={`${table.th} text-right`}>On rent now</th>
                                    <th className={`${table.th} text-right`}>In repair</th>
                                    <th className={`${table.th} text-right`}>Free now</th>
                                    <th className={table.th}>Upcoming bookings</th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {live.filter(r => r.locationId === hub.id).map(r => {
                                    const list = upcoming.filter(b => b.bike_id === r.bikeId && b.pickup_location_id === hub.id);
                                    return (
                                        <tr key={`${r.bikeId}-${r.locationId}`} className={table.tr}>
                                            <td className={`${table.td} font-medium text-slate-900`}>{bikeName(r.bikeId)}</td>
                                            <td className={`${table.td} text-right tabular-nums`}>{r.units}</td>
                                            <td className={`${table.td} text-right tabular-nums`}>{r.onRent}</td>
                                            <td className={`${table.td} text-right`}>
                                                <div className="flex items-center justify-end gap-2">
                                                    {r.inRepair > 0 && <span className="tabular-nums text-amber-700 font-semibold">{r.inRepair}</span>}
                                                    <button type="button" onClick={() => setRepairFor(r)} disabled={r.units - r.inRepair <= 0}
                                                        className="text-xs font-medium text-brand hover:underline disabled:text-slate-300 disabled:no-underline whitespace-nowrap">
                                                        + Repair
                                                    </button>
                                                </div>
                                            </td>
                                            <td className={`${table.td} text-right`}>
                                                <Badge tone={r.free <= 0 ? 'danger' : r.free <= Math.ceil(r.units * 0.2) ? 'warning' : 'success'}>{Math.max(0, r.free)} free</Badge>
                                            </td>
                                            <td className={table.td}>
                                                {list.length === 0 ? <span className="text-xs text-slate-400">None</span> : (
                                                    <ol className="space-y-1">
                                                        {list.slice(0, 5).map((b, i) => (
                                                            <li key={b.booking_id} className="text-xs text-slate-600">
                                                                <span className="font-semibold text-slate-800">{i + 1}.</span>{' '}
                                                                {short(b.pickup_date, b.pickup_time)} → {short(b.drop_date, b.drop_time)} · {b.user_name || 'Customer'}
                                                                {b.status === 'started' && <span className="ml-1 text-emerald-700 font-semibold">(on rent)</span>}
                                                            </li>
                                                        ))}
                                                        {list.length > 5 && <li className="text-xs text-slate-400">+{list.length - 5} more</li>}
                                                    </ol>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            ))}
            {repairFor && <RepairModal row={repairFor} bikeName={bikeName(repairFor.bikeId)} hubName={hubName(repairFor.locationId)} onClose={() => setRepairFor(null)} onSaved={onChanged} />}
            {fixing && <FixRepairModal repair={fixing} label={`${fixing.units} × ${bikeName(fixing.bike_id)} at ${hubName(fixing.location_id)}`} onClose={() => setFixing(null)} onSaved={onChanged} />}
        </Panel>
    );
};

/** Send units of one model at one hub to repair. */
const RepairModal: React.FC<{ row: HubAvailability; bikeName: string; hubName: string; onClose: () => void; onSaved: () => void }> = ({ row, bikeName, hubName, onClose, onSaved }) => {
    const max = Math.max(0, row.units - row.inRepair);
    const [units, setUnits] = useState('1');
    const [reason, setReason] = useState('');
    const [notes, setNotes] = useState('');
    const [back, setBack] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const REASONS = ['Puncture / tyre', 'Battery / charging', 'Brakes', 'Accident damage', 'Electrical fault', 'Scheduled service'];

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        const n = Math.floor(Number(units));
        if (!(n >= 1 && n <= max)) { setError(`Enter 1 to ${max} units.`); return; }
        if (!reason.trim()) { setError('Give a reason.'); return; }
        setSaving(true); setError(null);
        try {
            await api.admin.openRepair({ bikeId: row.bikeId, locationId: row.locationId, units: n, reason: reason.trim(), notes: notes.trim(), expectedBack: back });
            onSaved(); onClose();
        } catch (err: any) {
            setError(err?.message || 'Could not save');
        } finally { setSaving(false); }
    };

    return (
        <Modal as="form" title={`Send to repair · ${bikeName}`} description={`${hubName}: ${row.units} units, ${row.inRepair} already in repair. Units in repair cannot be booked until marked fixed.`}
            onClose={onClose} onSubmit={save}
            footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving || max === 0}>{saving ? 'Saving…' : 'Send to repair'}</Button></>}>
            <div className="space-y-4">
                <Field label={`Units (max ${max})`} htmlFor="rep-units">
                    <input id="rep-units" type="number" min={1} max={max} step={1} value={units} onChange={e => setUnits(e.target.value)} className={inputCls} />
                </Field>
                <Field label="Reason" htmlFor="rep-reason">
                    <input id="rep-reason" list="rep-reasons" value={reason} onChange={e => setReason(e.target.value)} className={inputCls} placeholder="e.g. Brakes" maxLength={200} />
                    <datalist id="rep-reasons">{REASONS.map(r => <option key={r} value={r} />)}</datalist>
                </Field>
                <Field label="Notes (optional)" htmlFor="rep-notes">
                    <textarea id="rep-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} className={textareaCls} placeholder="Registration number, workshop, cost…" maxLength={1000} />
                </Field>
                <Field label="Expected back (optional)" htmlFor="rep-back">
                    <input id="rep-back" type="date" value={back} onChange={e => setBack(e.target.value)} className={inputCls} />
                </Field>
                {error && <p className="text-sm text-rose-600">{error}</p>}
            </div>
        </Modal>
    );
};

/** Close a repair: its units become bookable again. */
const FixRepairModal: React.FC<{ repair: BikeRepair; label: string; onClose: () => void; onSaved: () => void }> = ({ repair, label, onClose, onSaved }) => {
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true); setError(null);
        try { await api.admin.closeRepair(repair.id, note.trim()); onSaved(); onClose(); }
        catch (err: any) { setError(err?.message || 'Could not save'); }
        finally { setSaving(false); }
    };
    return (
        <Modal as="form" title="Mark repair fixed" description={`${label} · ${repair.reason}. These units become bookable again.`} onClose={onClose} onSubmit={save}
            footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Mark fixed'}</Button></>}>
            <Field label="What was done (optional)" htmlFor="fix-note">
                <textarea id="fix-note" rows={3} value={note} onChange={e => setNote(e.target.value)} className={textareaCls} placeholder="e.g. Brake pads replaced, Rs. 450" maxLength={1000} />
            </Field>
            {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </Modal>
    );
};
