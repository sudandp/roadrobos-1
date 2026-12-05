import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import {
  BookingError,
  corsHeaders,
  errorResponse,
  finalizeIntent,
  json,
  prepareIntent,
  publicQuote,
  serviceClient,
} from '../_shared/booking.ts';
import { announceBooking } from '../_shared/notify.ts';

// Cash-at-pickup booking. The amount due is calculated on the server; the
// booking and rider rows are written in one transaction with a stock check.
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const supabase = serviceClient();
    const body = await req.json();
    const { intentId, bookingRef, quote } = await prepareIntent(supabase, req, body, 'CASH');

    let result;
    try {
      result = await finalizeIntent(supabase, intentId, null, null);
    } catch (error) {
      // PostgREST errors are plain objects, not Error instances.
      if (String((error as { message?: unknown })?.message ?? '').includes('no_stock')) {
        throw new BookingError('no_stock', 'This bike is no longer available for booking.', 409);
      }
      throw error;
    }

    if (result.status === 'completed') announceBooking(result.booking_ref ?? bookingRef);
    return json({ success: true, bookingId: result.booking_ref ?? bookingRef, id: result.booking_uuid, quote: publicQuote(quote) });
  } catch (error) {
    return errorResponse(error, 'Create cash booking');
  }
});
