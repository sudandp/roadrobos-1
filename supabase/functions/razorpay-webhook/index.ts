import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { finalizeIntent, serviceClient } from '../_shared/booking.ts';
import { announceBooking } from '../_shared/notify.ts';
import { verifyHmacSha256 } from '../_shared/razorpay.ts';

// Razorpay webhook (configure in Dashboard → Webhooks with event `payment.captured`).
// Backup completion path for when the browser closes before payment-verify runs.
// Deployed with verify_jwt = false; authenticity comes from X-Razorpay-Signature.
// Docs: https://razorpay.com/docs/webhooks/validate-test/

const ok = (body: Record<string, unknown> = { ok: true }) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });

serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) {
    console.error('RAZORPAY_WEBHOOK_SECRET is not configured');
    return new Response('Not configured', { status: 503 });
  }

  const raw = await req.text();
  if (raw.length > 1_000_000) return new Response('Payload too large', { status: 413 });
  if (!(await verifyHmacSha256(raw, req.headers.get('X-Razorpay-Signature'), secret))) {
    return new Response('Invalid signature', { status: 401 });
  }

  try {
    const event = JSON.parse(raw);
    if (event?.event !== 'payment.captured') return ok({ ignored: event?.event ?? 'unknown' });

    const payment = event?.payload?.payment?.entity;
    if (!payment?.id || !payment?.order_id) return ok({ ignored: 'no order' });

    const supabase = serviceClient();
    const { data: intent, error } = await supabase
      .from('booking_intents')
      .select('id, amount_paise, payment_mode')
      .eq('razorpay_order_id', payment.order_id)
      .maybeSingle();
    if (error) throw error;
    if (!intent || intent.payment_mode !== 'ONLINE') return ok({ ignored: 'unknown order' });

    if (payment.status !== 'captured' || payment.currency !== 'INR' || payment.amount !== intent.amount_paise) {
      console.error('Webhook payment does not match intent', payment.id);
      return ok({ ignored: 'mismatch' });
    }

    const result = await finalizeIntent(supabase, intent.id, payment.id, intent.amount_paise);
    if (result.status === 'completed') announceBooking(result.booking_ref);
    else if (result.status !== 'already_completed') {
      console.error('Webhook finalize needs attention:', result.status, result.booking_ref);
    }
    return ok({ status: result.status });
  } catch (error) {
    // Non-2xx makes Razorpay retry, which is safe because finalisation is idempotent.
    console.error('Webhook processing failed:', error instanceof Error ? error.message : 'unknown');
    return new Response('Processing failed', { status: 500 });
  }
});
