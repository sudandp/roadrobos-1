// Shared server-side booking preparation. The browser sends only *what* to book
// (bike, dates, rider details, coupon code); every price is computed here from
// database tariffs and saved in an immutable booking_intents row.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { validateBookingDocumentRefs } from './secureDocumentRef.ts';
import { type BikeTariff, type OfferRow, PricingError, type Quote, quoteBooking } from './pricing.ts';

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

/** The signed-in Supabase user, or null for guests / the anon key. */
async function callerUserId(supabase: SupabaseClient, req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data?.user ? null : data.user.id;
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
  const userId = await callerUserId(supabase, req);

  const { data: bike, error: bikeError } = await supabase
    .from('bikes')
    .select('id,name,availability,total_stock,booked_count,available_count,price_hour,price_day,price_week,price_month,price_quarterly,price_yearly')
    .eq('id', bikeId)
    .maybeSingle<BikeTariff>();
  if (bikeError) throw bikeError;
  if (!bike) throw new BookingError('invalid_bike', 'This bike is not available.');
  const available = bike.available_count ?? Math.max(0, (bike.total_stock ?? 1) - (bike.booked_count ?? 0));
  if (!BOOKABLE.has(String(bike.availability ?? '').toLowerCase()) || available <= 0) {
    throw new BookingError('no_stock', 'This bike is no longer available for booking.', 409);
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
      pickup_location: pickupLocation,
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
