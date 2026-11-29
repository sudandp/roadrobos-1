import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, errorResponse, json, prepareIntent, publicQuote, serviceClient } from '../_shared/booking.ts';
import { createOrder, razorpayKeys } from '../_shared/razorpay.ts';

// Starts an online booking: prices it on the server, stores an immutable intent,
// and creates a Razorpay order for exactly that amount. Any price fields sent by
// the browser (totalPayable, baseFare, platformFee, discountAmount) are ignored.
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { keyId } = razorpayKeys();
    const supabase = serviceClient();
    const body = await req.json();
    const { intentId, bookingRef, quote } = await prepareIntent(supabase, req, body, 'ONLINE');

    const order = await createOrder(quote.amountPaise, bookingRef, { booking_ref: bookingRef, intent_id: intentId });
    if (order.amount !== quote.amountPaise || order.currency !== 'INR') throw new Error('Razorpay order amount mismatch');

    const { error } = await supabase
      .from('booking_intents')
      .update({ razorpay_order_id: order.id })
      .eq('id', intentId)
      .is('razorpay_order_id', null);
    if (error) throw error;

    return json({
      success: true,
      bookingId: bookingRef,
      razorpayOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: keyId,
      quote: publicQuote(quote),
    });
  } catch (error) {
    return errorResponse(error, 'Create online booking');
  }
});
