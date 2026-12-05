/**
 * Shared booking helpers for the admin console.
 * The bookings table has used several column names over time (rider_name vs user_name,
 * total_payable vs total_fare…) and several "paid" spellings — normalise them in one place.
 */

export interface AdminBooking {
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
    rider_info_id?: string | null;
}

// "Mark paid" in the admin writes `completed`; Razorpay flows write `paid`.
const PAID_STATUSES = new Set(['paid', 'completed', 'success', 'captured', 'settled']);

export const isPaidStatus = (status?: string | null) => PAID_STATUSES.has((status || '').trim().toLowerCase());

export const normaliseBooking = (b: any): AdminBooking => ({
    ...b,
    id: String(b.id),
    booking_id: b.booking_id || '',
    user_name: b.user_name || b.rider_name || 'Guest',
    user_email: b.user_email || b.email_id || '',
    user_phone: b.user_phone || b.contact_number || '',
    bike_name: b.vehicle_name || b.bike_name || 'Unknown bike',
    pickup_location: b.pickup_location || '',
    total_fare: Number(b.total_payable || b.total_fare || 0),
});

/** Parses "2026-11-29" + "10:30" / "10:30 AM" / "10:30:00" into a local Date. */
export const toLocalDate = (date?: string, time?: string): Date | null => {
    if (!date) return null;
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) return null;
    let hours = 0, minutes = 0;
    const match = (time || '').match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i);
    if (match) {
        hours = Number(match[1]);
        minutes = Number(match[2]);
        const meridiem = match[3]?.toLowerCase();
        if (meridiem === 'pm' && hours < 12) hours += 12;
        if (meridiem === 'am' && hours === 12) hours = 0;
    }
    return new Date(y, m - 1, d, hours, minutes);
};

export const bookingWindow = (b: Pick<AdminBooking, 'pickup_date' | 'pickup_time' | 'drop_date' | 'drop_time'>) => ({
    start: toLocalDate(b.pickup_date, b.pickup_time),
    end: toLocalDate(b.drop_date, b.drop_time),
});
