import { type BookingDetails, type RiderInformation } from '../../types';
import { supabase } from '../supabaseClient';

const SAVED_RIDER_KEY = 'rr_saved_rider_profile';
const GUEST_BOOKINGS_KEY = 'rr_guest_bookings';

/**
 * Only treat a Supabase Auth user as a customer Google account when they signed in
 * via Google OAuth and are not an internal @roadrobos.com admin/staff session.
 */
export const isCustomerGoogleUser = (user: any): boolean => {
  if (!user) return false;
  const email = String(user.email || '').toLowerCase();
  if (email.endsWith('@roadrobos.com')) return false;
  const provider = user.app_metadata?.provider;
  const hasGoogleIdentity = Array.isArray(user.identities)
    ? user.identities.some((id: any) => id?.provider === 'google')
    : false;
  return provider === 'google' || hasGoogleIdentity;
};

export type SavedRiderProfile = Pick<
  Partial<RiderInformation>,
  | 'userName'
  | 'contactNumber'
  | 'alternateNumber'
  | 'emailId'
  | 'localAddress'
  | 'localAddressProof'
  | 'permanentAddress'
  | 'permanentAddressProof'
  | 'aadhaarNumber'
  | 'panNumber'
  | 'deliveryExecutive'
  | 'deliveryId'
>;

export interface GuestBookingSummary {
  bookingId: string;
  bikeName: string;
  bikeImage?: string;
  pickupLocation?: string;
  pickupDate: string;
  pickupTime: string;
  dropDate: string;
  dropTime: string;
  totalFare: number;
  paymentMode?: 'ONLINE' | 'CASH';
  paymentStatus?: string;
  confirmedAt?: string;
  userName?: string;
  /** Phone on the booking: needed (with the ID) to look up its live status. */
  contactNumber?: string;
  emailId?: string;
  /** Live fields from the server (customer_bookings). */
  status?: string;
  bikeType?: string;
  baseFare?: number | null;
  discount?: number | null;
  platformFee?: number | null;
  offerCode?: string | null;
  transactionId?: string | null;
  /** true when the status came from the server just now. */
  live?: boolean;
}

const BOOKING_DRAFT_KEY = 'rr_booking_draft';

const extractProfileFields = (info: Partial<RiderInformation>): SavedRiderProfile => ({
  userName: info.userName || '',
  contactNumber: info.contactNumber || '',
  alternateNumber: info.alternateNumber || '',
  emailId: info.emailId || '',
  localAddress: info.localAddress || '',
  localAddressProof: info.localAddressProof || '',
  permanentAddress: info.permanentAddress || '',
  permanentAddressProof: info.permanentAddressProof || 'Aadhaar Card',
  aadhaarNumber: info.aadhaarNumber || '',
  panNumber: info.panNumber || '',
  deliveryExecutive: Boolean(info.deliveryExecutive),
  deliveryId: info.deliveryId || '',
});

/** What a guest profile keeps in the browser: contact details only, never Aadhaar / PAN numbers. */
const localProfileFields = (info: Partial<RiderInformation> | SavedRiderProfile): SavedRiderProfile => {
  const { aadhaarNumber: _a, panNumber: _p, ...rest } = extractProfileFields(info as Partial<RiderInformation>);
  return rest;
};

export const saveGuestRiderProfile = (info: Partial<RiderInformation>) => {
  try {
    const profile = localProfileFields(info);
    if (!profile.userName && !profile.contactNumber && !profile.emailId) return;
    localStorage.setItem(SAVED_RIDER_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
};

export const readGuestRiderProfile = (): SavedRiderProfile | null => {
  try {
    const raw = localStorage.getItem(SAVED_RIDER_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as SavedRiderProfile;
    // Older versions saved ID numbers on the device: drop them.
    if (stored.aadhaarNumber || stored.panNumber) {
      const cleaned = localProfileFields(stored);
      localStorage.setItem(SAVED_RIDER_KEY, JSON.stringify(cleaned));
      return cleaned;
    }
    return stored;
  } catch {
    return null;
  }
};

export const clearGuestRiderProfile = () => {
  try {
    localStorage.removeItem(SAVED_RIDER_KEY);
  } catch {
    // ignore
  }
};

export const saveGuestBookingRecord = (details: BookingDetails) => {
  try {
    const existing = readGuestBookingRecords();
    const record: GuestBookingSummary = {
      bookingId: details.bookingId,
      bikeName: details.bike?.name || 'Electric Scooter',
      bikeImage: details.bike?.images?.[0],
      pickupLocation: details.searchParams?.pickupLocation,
      pickupDate: details.searchParams?.pickupDate,
      pickupTime: details.searchParams?.pickupTime,
      dropDate: details.searchParams?.dropDate,
      dropTime: details.searchParams?.dropTime,
      totalFare: details.totalPayable ?? details.totalFare,
      paymentMode: details.paymentMode,
      paymentStatus: details.paymentStatus,
      confirmedAt: details.confirmedAt || new Date().toISOString(),
      userName: details.user?.userName,
      contactNumber: details.user?.contactNumber,
      emailId: details.user?.emailId,
    };
    const deduped = [record, ...existing.filter(b => b.bookingId !== record.bookingId)].slice(0, 10);
    localStorage.setItem(GUEST_BOOKINGS_KEY, JSON.stringify(deduped));
  } catch {
    // ignore storage errors
  }
};

export const readGuestBookingRecords = (): GuestBookingSummary[] => {
  try {
    const raw = localStorage.getItem(GUEST_BOOKINGS_KEY);
    return raw ? (JSON.parse(raw) as GuestBookingSummary[]) : [];
  } catch {
    return [];
  }
};

const PROFILE_COLUMNS = 'id, created_at, user_name, contact_number, alternate_number, email_id, local_address, local_address_proof, permanent_address, permanent_address_proof, delivery_executive, delivery_id';

/**
 * A signed-in customer's rider rows, newest first, split into the account
 * profile (a row no booking points at) and rows that belong to bookings.
 * Bookings keep their own rider row as it was at booking time; editing the
 * profile never changes a booking's details.
 */
async function accountRows(userId: string) {
  const [{ data: rows, error }, { data: linked }] = await Promise.all([
    supabase.from('rider_information').select(PROFILE_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
    supabase.from('bookings').select('rider_info_id').eq('user_id', userId).not('rider_info_id', 'is', null).limit(500),
  ]);
  if (error) throw error;
  const used = new Set((linked || []).map((b: any) => b.rider_info_id));
  const all = (rows || []) as any[];
  return { profileRow: all.find(r => !used.has(r.id)) ?? null, latest: all[0] ?? null };
}

export const fetchUserRiderProfile = async (userId: string): Promise<SavedRiderProfile | null> => {
  try {
    const { profileRow, latest } = await accountRows(userId);
    const data = profileRow ?? latest;
    if (!data) return null;
    return {
      userName: data.user_name || '',
      contactNumber: data.contact_number || '',
      alternateNumber: data.alternate_number || '',
      emailId: data.email_id || '',
      localAddress: data.local_address || '',
      localAddressProof: data.local_address_proof || '',
      permanentAddress: data.permanent_address || '',
      permanentAddressProof: data.permanent_address_proof || 'Aadhaar Card',
      deliveryExecutive: Boolean(data.delivery_executive),
      deliveryId: data.delivery_id || '',
    };
  } catch {
    return null;
  }
};

/** Saves the account profile row (creates it if needed). Returns false if it failed. */
export const upsertUserRiderProfile = async (userId: string, info: Partial<RiderInformation>): Promise<boolean> => {
  try {
    const profile = extractProfileFields(info);
    if (!profile.userName && !profile.contactNumber) return false;
    const { profileRow } = await accountRows(userId);

    const payload = {
      user_id: userId,
      user_name: profile.userName || null,
      contact_number: profile.contactNumber || null,
      alternate_number: profile.alternateNumber || null,
      email_id: profile.emailId || null,
      local_address: profile.localAddress || null,
      local_address_proof: profile.localAddressProof || null,
      permanent_address: profile.permanentAddress || null,
      permanent_address_proof: profile.permanentAddressProof || 'Aadhaar Card',
      delivery_executive: Boolean(profile.deliveryExecutive),
      delivery_id: profile.deliveryId || null,
    };

    const { error } = profileRow
      ? await supabase.from('rider_information').update(payload).eq('id', profileRow.id)
      : await supabase.from('rider_information').insert(payload);
    if (error) throw error;
    return true;
  } catch (err) {
    console.warn('Failed to sync rider profile to account:', err);
    return false;
  }
};

/** "Not you?": forget this rider on this device (profile, saved bookings, unfinished booking form). */
export const clearGuestData = () => {
  try {
    localStorage.removeItem(SAVED_RIDER_KEY);
    localStorage.removeItem(GUEST_BOOKINGS_KEY);
    localStorage.removeItem(BOOKING_DRAFT_KEY);
  } catch {
    // ignore
  }
};

const phoneKey = (p?: string) => (p || '').replace(/\D/g, '').slice(-10);

/** Saved bookings grouped by the phone they were made with (the server checks ID + phone). */
const refsByPhone = (records: GuestBookingSummary[], fallbackPhone?: string) => {
  const groups = new Map<string, string[]>();
  for (const r of records) {
    const key = phoneKey(r.contactNumber || fallbackPhone);
    if (key.length !== 10) continue;
    groups.set(key, [...(groups.get(key) || []), r.bookingId].slice(0, 20));
  }
  return groups;
};

const normalisePayment = (s?: string) => (['completed', 'paid', 'success', 'captured', 'settled'].includes((s || '').toLowerCase()) ? 'PAID' : (s || 'pending').toUpperCase());

const fromServer = (b: any): GuestBookingSummary => ({
  bookingId: b.booking_ref,
  bikeName: b.vehicle_name || 'Electric Scooter',
  bikeType: b.bike_type || undefined,
  pickupLocation: b.hub || undefined,
  pickupDate: b.pickup_date || '',
  pickupTime: b.pickup_time || '',
  dropDate: b.drop_date || '',
  dropTime: b.drop_time || '',
  totalFare: Number(b.total_payable || 0),
  paymentMode: b.payment_mode === 'ONLINE' ? 'ONLINE' : 'CASH',
  paymentStatus: normalisePayment(b.payment_status),
  confirmedAt: b.created_at,
  userName: b.customer_name || undefined,
  contactNumber: b.customer_phone || undefined,
  emailId: b.customer_email || undefined,
  status: b.status || undefined,
  baseFare: b.base_fare == null ? null : Number(b.base_fare),
  discount: b.discount == null ? null : Number(b.discount),
  platformFee: b.platform_fee == null ? null : Number(b.platform_fee),
  offerCode: b.offer_code ?? null,
  transactionId: b.transaction_id ?? null,
  live: true,
});

/**
 * Current state of the customer's bookings from the server: their account's bookings
 * when signed in, plus this device's saved bookings (checked by ID + phone).
 * Bookings the server cannot confirm are kept as saved on the device (live: false).
 */
export const fetchLiveBookings = async (signedIn: boolean, fallbackPhone?: string): Promise<GuestBookingSummary[]> => {
  const local = readGuestBookingRecords();
  const groups = refsByPhone(local, fallbackPhone);
  const calls: Array<[string[], string | null]> = [...groups.entries()].map(([phone, refs]) => [refs, phone]);
  if (signedIn && calls.length === 0) calls.push([[], null]);

  const found = new Map<string, GuestBookingSummary>();
  let anyOk = false;
  await Promise.all(calls.map(async ([refs, phone]) => {
    const { data, error } = await supabase.rpc('customer_bookings', { p_refs: refs, p_phone: phone });
    if (error) { console.warn('Live booking status unavailable:', error.message); return; }
    anyOk = true;
    for (const row of (data || []) as any[]) found.set(row.booking_ref, fromServer(row));
  }));

  const merged = [...found.values()];
  for (const lb of local) {
    if (!found.has(lb.bookingId)) merged.push({ ...lb, live: false });
  }
  if (anyOk) {
    // Keep the device copy in step with the server (status, payment) for offline views.
    try {
      const refreshed = local.map(lb => found.get(lb.bookingId) ?? lb);
      localStorage.setItem(GUEST_BOOKINGS_KEY, JSON.stringify(refreshed));
    } catch { /* ignore */ }
  }
  return merged.sort((a, b) => String(b.confirmedAt || '').localeCompare(String(a.confirmedAt || '')));
};

/**
 * After Google sign-in: attach guest bookings to the account. The server links bookings
 * whose email matches the verified Google email, or this device's saved bookings (ID + phone).
 */
export const claimGuestBookings = async (fallbackPhone?: string) => {
  try {
    const groups = refsByPhone(readGuestBookingRecords(), fallbackPhone);
    const calls: Array<[string[], string | null]> = [...groups.entries()].map(([phone, refs]) => [refs, phone]);
    if (calls.length === 0) calls.push([[], null]);
    for (const [refs, phone] of calls) {
      const { error } = await supabase.rpc('claim_my_bookings', { p_refs: refs, p_phone: phone });
      if (error) console.warn('Could not link bookings to your account:', error.message);
    }
  } catch (err) {
    console.warn('Could not link bookings to your account:', err);
  }
};
