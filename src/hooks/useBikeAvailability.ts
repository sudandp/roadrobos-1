import { useEffect, useState } from 'react';
import { bikeAPI } from '../api';
import type { Bike, BikeSlot, SearchParams } from '../../types';

/**
 * Free units of every model for the customer's hub and pickup/drop window,
 * counted on the server. Re-checks every 30 s, when the tab becomes visible,
 * and whenever `refreshKey` changes (App reloads bikes on every booking via
 * Realtime, so pass the bike list or the bike).
 * Returns null until the first answer arrives.
 */
export function useBikeAvailability(params: Partial<SearchParams> | null | undefined, refreshKey?: unknown) {
    const [slots, setSlots] = useState<Record<number, BikeSlot> | null>(null);
    const key = params ? [params.pickupLocation, params.pickupDate, params.pickupTime, params.dropDate, params.dropTime].join('|') : '';

    useEffect(() => {
        let cancelled = false;
        const load = () => {
            bikeAPI.availability(params || {})
                .then(s => { if (!cancelled) setSlots(s); })
                .catch(err => console.warn('Availability check failed', err));
        };
        load();
        const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30_000);
        const onVisible = () => { if (document.visibilityState === 'visible') load(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, refreshKey]);

    return slots;
}

/** Sums the slots of every listed model with the same name (cards group by name). */
export function slotForGroup(bike: Bike, allBikes: Bike[], slots: Record<number, BikeSlot> | null): BikeSlot | undefined {
    if (!slots) return undefined;
    const ids = allBikes.filter(b => b.name === bike.name).map(b => b.id);
    if (!ids.includes(bike.id)) ids.push(bike.id);
    const parts = ids.map(id => slots[id]).filter(Boolean) as BikeSlot[];
    if (parts.length === 0) return undefined;
    return parts.reduce((a, s) => ({ units: a.units + s.units, available: a.available + s.available }), { units: 0, available: 0 });
}

/** Models a customer can book (same rule as the bike cards). */
export const isBookableModel = (b: Bike) => ['Available', 'Limited'].includes(b.availability) && b.type === 'Electric';

/**
 * Total free units right now at each hub, summed over bookable models.
 * Reloads whenever `active` turns true (e.g. the hub dropdown opens) and when bikes change.
 */
export function useHubTotals(hubNames: string[], bikes: Bike[], active: boolean) {
    const [totals, setTotals] = useState<Record<string, number>>({});
    const key = hubNames.join('|');

    useEffect(() => {
        if (!active || hubNames.length === 0) return;
        let cancelled = false;
        const bookable = new Set(bikes.filter(isBookableModel).map(b => b.id));
        Promise.all(hubNames.map(async name => {
            const slots = await bikeAPI.availability({ pickupLocation: name });
            const sum = Object.entries(slots).reduce((a, [id, s]) => a + (bookable.has(Number(id)) ? s.available : 0), 0);
            return [name, sum] as const;
        }))
            .then(pairs => { if (!cancelled) setTotals(Object.fromEntries(pairs)); })
            .catch(err => console.warn('Hub totals failed', err));
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, bikes, active]);

    return totals;
}
