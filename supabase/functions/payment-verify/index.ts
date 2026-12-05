import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { BookingError, corsHeaders, errorResponse, finalizeIntent, json, serviceClient } from '../_shared/booking.ts';
import { announceBooking } from '../_shared/notify.ts';
import { confirmCapturedPayment, RazorpayError, razorpayKeys, verifyHmacSha256 } from '../_shared/razorpay.ts';

// Completes an online booking after Razorpay Checkout returns.
// 1. Checks the checkout signature.
// 2. Loads the server-side intent for the order (browser booking data is ignored).
// 3. Fetches the payment from Razorpay: same order, exact amount, captured.
// 4. Finalises atomically and idempotently (safe to retry; replays are rejected).
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { keySecret } = razorpayKeys();
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = await req.json();
    if (typeof orderId !== 'string' || typeof paymentId !== 'string') {
      throw new BookingError('invalid_payment', 'Missing payment details.');
    }

    if (!(await verifyHmacSha256(`${orderId}|${paymentId}`, signature, keySecret))) {
      throw new BookingError('invalid_signature', 'Invalid payment signature');
    }

    const supabase = serviceClient();
    const { data: intent, error } = await supabase
      .from('booking_intents')
      .select('id, booking_ref, amount_paise, payment_mode')
      .eq('razorpay_order_id', orderId)
      .maybeSingle();
    if (error) throw error;
    if (!intent || intent.payment_mode !== 'ONLINE') throw new BookingError('unknown_order', 'Unknown payment order.', 404);

    try {
      await confirmCapturedPayment(paymentId, orderId, intent.amount_paise);
    } catch (err) {
      if (err instanceof RazorpayError) {
        console.error('Payment confirmation rejected:', err.message);
        throw new BookingError('payment_not_confirmed', 'Payment could not be confirmed. If money was deducted, contact support with your payment ID.', 402);
      }
      throw err;
    }

    const result = await finalizeIntent(supabase, intent.id, paymentId, intent.amount_paise);
    switch (result.status) {
      case 'completed':
        announceBooking(result.booking_ref);
        return json({ success: true, verified: true, bookingId: result.booking_ref, id: result.booking_uuid });
      case 'already_completed':
        return json({ success: true, verified: true, bookingId: result.booking_ref, id: result.booking_uuid });
      case 'no_stock':
      case 'needs_refund':
        return json({
          success: false,
          code: 'no_stock',
          bookingId: result.booking_ref,
          error: 'Payment received, but this bike was booked by someone else moments ago. Your payment will be refunded; please contact support with your payment ID.',
        }, 409);
      default:
        return json({ success: false, code: result.status, error: 'This order has already been paid with a different payment. Please contact support.' }, 409);
    }
  } catch (error) {
    return errorResponse(error, 'Payment verification');
  }
});
