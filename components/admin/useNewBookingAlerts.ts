import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../src/supabaseClient';

// In-app "booking received" alarm for the admin console (free: Supabase
// Realtime + browser APIs). New bookings arrive by Realtime INSERT events,
// with a 20-second poll as backup. A live arrival rings the alert sound in a
// loop and keeps its pop-up open until a staff member acknowledges it.
// Acknowledging in one tab silences the other tabs of the same browser.
// Bookings made while nobody was signed in only show in the bell and badge.

export interface NewBooking {
    bookingId: string;
    customer: string;
    bike: string;
    pickup: string;
    amount: number;
    paymentMode: string;
    createdAt: string;
}

const SEEN_KEY = 'adminBookingsSeenAt';
const POLL_MS = 20_000;
const SOUND_URL = '/sounds/new-booking.mp3';
const COLUMNS = 'booking_id,user_name,vehicle_name,pickup_date,pickup_time,total_payable,payment_mode,created_at';

const toNewBooking = (r: Record<string, any>): NewBooking => ({
    bookingId: String(r.booking_id ?? ''),
    customer: r.user_name || 'Customer',
    bike: r.vehicle_name || 'Bike',
    pickup: [r.pickup_date, r.pickup_time].filter(Boolean).join(' '),
    amount: Number(r.total_payable || 0),
    paymentMode: String(r.payment_mode || 'CASH').toUpperCase(),
    createdAt: r.created_at || new Date().toISOString(),
});

const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

function desktopNotify(b: NewBooking, onClick: () => void) {
    if (!notificationsSupported() || Notification.permission !== 'granted') return null;
    try {
        const n = new Notification(`New booking: ${b.bike}`, {
            body: `${b.customer} · pickup ${b.pickup} · ₹${b.amount.toLocaleString('en-IN')} ${b.paymentMode === 'ONLINE' ? 'paid' : 'cash'}`,
            tag: b.bookingId,
            icon: '/logo-mark.png',
            requireInteraction: true,
        });
        n.onclick = () => { window.focus(); onClick(); n.close(); };
        return n;
    } catch {
        return null; // some mobile WebViews expose Notification but refuse to construct it
    }
}

export function useNewBookingAlerts(onOpen: () => void) {
    const [unseen, setUnseen] = useState<NewBooking[]>([]);
    const [pending, setPending] = useState<NewBooking[]>([]); // ringing, not yet acknowledged
    const [soundBlocked, setSoundBlocked] = useState(false);
    const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
        notificationsSupported() ? Notification.permission : 'unsupported'
    );
    const known = useRef(new Set<string>());
    const latest = useRef<string>('');
    const audio = useRef<HTMLAudioElement | null>(null);
    const notes = useRef<Notification[]>([]);
    const channel = useRef<BroadcastChannel | null>(null);
    const onOpenRef = useRef(onOpen);
    onOpenRef.current = onOpen;
    const pendingRef = useRef(0);
    pendingRef.current = pending.length;

    const getAudio = () => {
        if (!audio.current) {
            audio.current = new Audio(SOUND_URL);
            audio.current.loop = true;
            audio.current.preload = 'auto';
        }
        return audio.current;
    };

    const startAlarm = useCallback(() => {
        const a = getAudio();
        a.loop = true;
        a.currentTime = 0;
        a.play().then(() => setSoundBlocked(false)).catch(() => setSoundBlocked(true));
    }, []);

    const stopAlarm = useCallback(() => {
        const a = audio.current;
        if (a) { a.pause(); a.currentTime = 0; }
        notes.current.forEach(n => n.close());
        notes.current = [];
    }, []);

    const seenAt = () => {
        const saved = localStorage.getItem(SEEN_KEY);
        if (saved) return saved;
        const now = new Date().toISOString(); // first run: don't flood with history
        localStorage.setItem(SEEN_KEY, now);
        return now;
    };

    const add = useCallback((rows: NewBooking[], live: boolean) => {
        const fresh = rows.filter(b => b.bookingId && !known.current.has(b.bookingId));
        if (fresh.length === 0) return;
        fresh.forEach(b => {
            known.current.add(b.bookingId);
            if (b.createdAt > latest.current) latest.current = b.createdAt;
        });
        setUnseen(prev => [...fresh, ...prev].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50));
        if (live) {
            setPending(prev => [...fresh, ...prev].slice(0, 10));
            startAlarm();
            fresh.forEach(b => {
                const n = desktopNotify(b, () => onOpenRef.current());
                if (n) notes.current.push(n);
            });
        }
    }, [startAlarm]);

    const fetchSince = useCallback(async (since: string) => {
        const { data, error } = await supabase
            .from('bookings')
            .select(COLUMNS)
            .gt('created_at', since)
            .order('created_at', { ascending: false })
            .limit(50);
        if (error) throw error;
        return (data || []).map(toNewBooking);
    }, []);

    /** Stops the sound and closes every pop-up (this tab and other tabs). */
    const acknowledge = useCallback((broadcast = true) => {
        stopAlarm();
        setPending([]);
        if (broadcast) channel.current?.postMessage('ack');
    }, [stopAlarm]);

    useEffect(() => {
        let cancelled = false;
        const since = seenAt();
        latest.current = since;

        // Backlog: bookings since this browser last looked. Badge only, no sound.
        fetchSince(since).then(rows => { if (!cancelled) add(rows, false); }).catch(() => {});

        const realtime = supabase
            .channel('admin-new-bookings')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings' },
                payload => add([toNewBooking(payload.new as Record<string, any>)], true))
            .subscribe();

        const timer = setInterval(() => {
            fetchSince(latest.current).then(rows => { if (!cancelled) add(rows, true); }).catch(() => {});
        }, POLL_MS);

        if ('BroadcastChannel' in window) {
            channel.current = new BroadcastChannel('admin-booking-alerts');
            channel.current.onmessage = e => { if (e.data === 'ack') acknowledge(false); };
        }

        // Browsers only allow sound after the user has interacted with the page.
        // The first click unlocks audio, and resumes the alarm if one is pending.
        const unlock = () => {
            const a = getAudio();
            if (!a.paused) return;
            if (pendingRef.current > 0) { startAlarm(); return; }
            a.muted = true;
            a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
        };
        window.addEventListener('pointerdown', unlock, { once: true });

        return () => {
            cancelled = true;
            clearInterval(timer);
            supabase.removeChannel(realtime);
            channel.current?.close();
            channel.current = null;
            window.removeEventListener('pointerdown', unlock);
            stopAlarm();
        };
    }, [add, fetchSince, acknowledge, stopAlarm, startAlarm]);

    const markSeen = useCallback(() => {
        // Server and browser clocks can differ; keep whichever is later.
        const newest = Math.max(Date.now(), Date.parse(latest.current) || 0);
        localStorage.setItem(SEEN_KEY, new Date(newest).toISOString());
        setUnseen([]);
    }, []);

    const enableDesktopAlerts = useCallback(async () => {
        if (!notificationsSupported()) return;
        setPermission(await Notification.requestPermission());
    }, []);

    /** Plays the alert sound once (used by "Test sound" and to unblock audio). */
    const testSound = useCallback(() => {
        const a = getAudio();
        if (pending.length > 0) { startAlarm(); return; }
        a.loop = false;
        a.currentTime = 0;
        a.play().then(() => setSoundBlocked(false)).catch(() => setSoundBlocked(true));
    }, [pending.length, startAlarm]);

    return { unseen, pending, soundBlocked, acknowledge, markSeen, permission, enableDesktopAlerts, testSound };
}
