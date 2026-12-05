// Shared server-side booking preparation. The browser sends only *what* to book
// (bike, dates, rider details, coupon code); every price is computed here from
// database tariffs and saved in an immutable booking_intents row.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { validateBookingDocumentRefs } from './secureDocumentRef.ts';
import { type BikeTariff, type OfferRow, PricingError, type Quote, quoteBooking } from './pricing.ts';
import { encryptField, fieldKeyFromEnv, isEncryptedField } from './fieldCrypto.ts';
import { hashSecret, secretHash, TOKEN_TTL_SECONDS } from './emailVerification.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

/** An error whose message is safe to show to the customer. */
export class BookingError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
    this.name = 'BookingError';
  }
}

export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const BOOKABLE = new Set(['available', 'limited']);
const DOCUMENT_ERROR = /^(Missing|Invalid) (aadhaar|pan|license|local-address-proof) document/;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Converts any thrown error into a response without leaking internals. */
export function errorResponse(error: unknown, context: string) {
  if (error instanceof BookingError) return json({ error: error.message, code: error.code }, error.status);
  if (error instanceof PricingError) return json({ error: error.message, code: error.code }, 400);
  if (error instanceof Error && DOCUMENT_ERROR.test(error.message)) return json({ error: error.message, code: 'invalid_document' }, 400);
  console.error(`${context} failed:`, error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error');
  return json({ error: 'Booking could not be processed. Please try again or contact support.' }, 500);
}

interface Caller { id: string; email: string | null; emailConfirmed: boolean }

/** The signed-in Supabase user, or null for guests / the anon key. */
async function caller(supabase: SupabaseClient, req: Request): Promise<Caller | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return { id: data.user.id, email: data.user.email?.toLowerCase() ?? null, emailConfirmed: !!data.user.email_confirmed_at };
}

/**
 * Every booking needs an email the customer has proved they own: either a
 * signed-in account whose email is verified (Google) and matches, or a token
 * from the email-verify function for this exact email, issued in the last 3 hours.
 */
export async function assertVerifiedEmail(supabase: SupabaseClient, who: Caller | null, email: string, token: string) {
  if (who?.emailConfirmed && who.email === email) return;
  // Rollout switch: until REQUIRE_EMAIL_VERIFICATION=true is set, bookings from
  // the previous website version (which sends no token) are still accepted.
  if ((Deno.env.get('REQUIRE_EMAIL_VERIFICATION') ?? '').trim().toLowerCase() !== 'true') return;
  if (!token) throw new BookingError('email_unverified', 'Please verify your email address before booking.', 403);
  const { data, error } = await supabase
    .from('email_verifications')
    .select('id')
    .eq('token_hash', await secretHash(hashSecret(), 'token', token))
    .eq('email', email)
    .gte('verified_at', new Date(Date.now() - TOKEN_TTL_SECONDS * 1000).toISOString())
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new BookingError('email_unverified', 'Your email verification has expired or does not match. Please verify your email again.', 403);
}

/** ID numbers are stored encrypted only (never in plain text). */
async function sealIdNumber(value: string): Promise<string> {
  if (!value || isEncryptedField(value)) return value;
  if (!/[A-Za-z0-9]/.test(value)) return '';
  return encryptField(value, await fieldKeyFromEnv());
}

function riderSnapshot(rider: Record<string, unknown>) {
  validateBookingDocumentRefs(rider);
  const snapshot = {
    userName: text(rider.userName, 120),
    emailId: text(rider.emailId, 160).toLowerCase(),
    contactNumber: text(rider.contactNumber, 20),
    altContactNumber: text(rider.altContactNumber, 20),
    address: text(rider.address, 500),
    idCardType: text(rider.idCardType, 40) || 'Aadhaar Card',
    idCardNumber: text(rider.idCardNumber, 40),
    aadhaarDocumentUrl: rider.aadhaarDocumentUrl ?? null,
    panDocumentUrl: rider.panDocumentUrl ?? null,
    licenseDocumentUrl: rider.licenseDocumentUrl || null,
    localAddressProof: text(rider.localAddressProof, 80) || null,
    localAddressProofDocumentUrl: rider.localAddressProofDocumentUrl || null,
    permanentAddress: text(rider.permanentAddress, 500) || null,
    permanentAddressProof: text(rider.permanentAddressProof, 40) || null,
  };
  if (!snapshot.userName) throw new BookingError('invalid_rider', 'Rider name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(snapshot.emailId)) throw new BookingError('invalid_rider', 'A valid email is required.');
  if (!/^\+?[0-9 -]{10,15}$/.test(snapshot.contactNumber)) throw new BookingError('invalid_rider', 'A valid contact number is required.');
  return snapshot;
}

async function loadOffer(supabase: SupabaseClient, code: string): Promise<OfferRow & { usage_limit_per_user: number | null }> {
  const { data, error } = await supabase
    .from('offers')
    .select('code,status,discount_percent,flat_amount,validity_date,min_booking,applicable_cities,usage_limit_per_user')
    .ilike('code', code.replace(/[\\%_]/g, (c) => `\\${c}`))
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new BookingError('invalid_coupon', 'Invalid or expired coupon code.');
  return data;
}

async function assertCouponUsageLeft(
  supabase: SupabaseClient,
  offer: { code: string | null; usage_limit_per_user: number | null },
  userId: string | null,
  email: string,
) {
  const limit = Number(offer.usage_limit_per_user ?? 0);
  if (!(limit > 0) || !offer.code) return;
  const count = async (column: string, value: string) => {
    const { count, error } = await supabase
      .from('booking_intents')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'completed')
      .eq('offer_code', offer.code)
      .eq(column, value);
    if (error) throw error;
    return count ?? 0;
  };
  const used = Math.max(userId ? await count('user_id', userId) : 0, await count('rider_email', email));
  if (used >= limit) throw new BookingError('coupon_used', 'You have already used this coupon.');
}

/** The active pickup hub with this name (case-insensitive), or a customer-safe error. */
async function resolveHub(supabase: SupabaseClient, name: string): Promise<{ id: number; name: string }> {
  const { data, error } = await supabase
    .from('pickup_locations')
    .select('id,name,status,is_active')
    .ilike('name', name.replace(/[\\%_]/g, (c) => `\\${c}`));
  if (error) throw error;
  const hub = (data ?? []).find((h) => h.is_active !== false && ['active', 'busy', 'live'].includes(String(h.status ?? 'active').toLowerCase()));
  if (!hub) throw new BookingError('invalid_hub', 'This pickup hub is not accepting bookings. Please choose another hub.');
  return { id: hub.id, name: hub.name };
}

const localTs = (date: unknown, time: unknown) => {
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date ?? ''));
  if (!d) return null;
  const t = /^(\d{1,2}):(\d{2})/.exec(String(time ?? '')) ?? ['', '00', '00'];
  return `${d[1]}-${d[2]}-${d[3]} ${t[1].padStart(2, '0')}:${t[2]}:00`;
};

/** Free units of a model at a hub (null = all hubs) for the booking window. */
async function freeUnits(
  supabase: SupabaseClient,
  bikeId: number,
  locationId: number | null,
  w: { pickupDate: unknown; pickupTime: unknown; dropDate: unknown; dropTime: unknown },
): Promise<number> {
  const { data, error } = await supabase.rpc('bike_slot', {
    p_bike_id: bikeId,
    p_location_id: locationId,
    p_start: localTs(w.pickupDate, w.pickupTime),
    p_end: localTs(w.dropDate, w.dropTime),
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return Number(row?.free ?? 0);
}

export interface PreparedIntent {
  intentId: string;
  bookingRef: string;
  quote: Quote;
}

/** Validates the request, prices it on the server and stores an immutable intent. */
export async function prepareIntent(
  supabase: SupabaseClient,
  req: Request,
  body: Record<string, any>,
  paymentMode: 'ONLINE' | 'CASH',
): Promise<PreparedIntent> {
  const bikeId = Number(body?.bikeId ?? body?.bike?.id);
  if (!Number.isInteger(bikeId) || bikeId <= 0) throw new BookingError('invalid_bike', 'Invalid bike.');
  const sp = body?.searchParams ?? {};
  const window = { pickupDate: sp.pickupDate, pickupTime: sp.pickupTime, dropDate: sp.dropDate, dropTime: sp.dropTime };
  const city = text(sp.city, 80) || null;
  const pickupLocation = text(sp.pickupLocation, 200) || null;
  const rider = riderSnapshot(body?.user ?? {});
  const who = await caller(supabase, req);
  const userId = who?.id ?? null;
  await assertVerifiedEmail(supabase, who, rider.emailId, text(body?.emailToken, 200));
  rider.idCardNumber = await sealIdNumber(rider.idCardNumber);

  const { data: bike, error: bikeError } = await supabase
    .from('bikes')
    .select('id,name,availability,total_stock,booked_count,available_count,price_hour,price_day,price_week,price_month,price_quarterly,price_yearly')
    .eq('id', bikeId)
    .maybeSingle<BikeTariff>();
  if (bikeError) throw bikeError;
  if (!bike) throw new BookingError('invalid_bike', 'This bike is not available.');
  if (!BOOKABLE.has(String(bike.availability ?? '').toLowerCase())) {
    throw new BookingError('no_stock', 'This bike is no longer available for booking.', 409);
  }

  // Units are counted per pickup hub and only for the booked time window.
  const hub = pickupLocation ? await resolveHub(supabase, pickupLocation) : null;
  const free = await freeUnits(supabase, bike.id, hub?.id ?? null, window);
  if (free <= 0) {
    throw new BookingError(
      'no_stock',
      hub ? `This bike is fully booked at ${hub.name} for the selected time. Please choose another time or hub.` : 'This bike is no longer available for booking.',
      409,
    );
  }

  const couponCode = text(body?.couponCode, 40);
  const offer = couponCode ? await loadOffer(supabase, couponCode) : null;
  const quote = quoteBooking(bike, window, offer, city);
  if (offer) await assertCouponUsageLeft(supabase, offer, userId, rider.emailId);
  if (paymentMode === 'ONLINE' && quote.amountPaise < 100) {
    throw new BookingError('amount_too_low', 'Online payment needs a total of at least ₹1. Choose cash or remove the coupon.');
  }

  const bookingRef = `BK${Date.now()}${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0, 4)}`;
  const { data: intent, error: intentError } = await supabase
    .from('booking_intents')
    .insert({
      booking_ref: bookingRef,
      payment_mode: paymentMode,
      user_id: userId,
      rider_email: rider.emailId,
      bike_id: bike.id,
      city,
      pickup_location: hub?.name ?? pickupLocation,
      pickup_location_id: hub?.id ?? null,
      pickup_date: window.pickupDate,
      pickup_time: window.pickupTime,
      drop_date: window.dropDate,
      drop_time: window.dropTime,
      rider,
      offer_code: quote.offerCode,
      base_fare: quote.baseFare,
      discount: quote.discount,
      platform_fee: quote.platformFee,
      total_payable: quote.totalPayable,
      amount_paise: quote.amountPaise,
    })
    .select('id')
    .single();
  if (intentError) throw intentError;

  return { intentId: intent.id, bookingRef, quote };
}

export function publicQuote(quote: Quote) {
  const { baseFare, weekendSurcharge, discount, platformFee, totalPayable, offerCode } = quote;
  return { baseFare, weekendSurcharge, discount, platformFee, totalPayable, offerCode };
}

export interface FinalizeResult {
  status: 'completed' | 'already_completed' | 'no_stock' | 'duplicate_payment' | 'needs_refund';
  booking_ref: string;
  booking_uuid?: string;
}

/** Atomic, idempotent completion (see finalize_booking_intent in the migrations). */
export async function finalizeIntent(
  supabase: SupabaseClient,
  intentId: string,
  paymentId: string | null,
  paidPaise: number | null,
): Promise<FinalizeResult> {
  const { data, error } = await supabase.rpc('finalize_booking_intent', {
    p_intent_id: intentId,
    p_payment_id: paymentId,
    p_paid_paise: paidPaise,
  });
  if (error) throw error;
  return data as FinalizeResult;
}
