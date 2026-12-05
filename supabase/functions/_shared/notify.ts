// Fire-and-forget trigger for the notify-booking function. Call it only when
// finalize_booking_intent() returns 'completed' (never 'already_completed'),
// so each booking is announced exactly once even if payment-verify and the
// Razorpay webhook both run. It never throws and never delays the response.

type EdgeRuntimeLike = { waitUntil(promise: Promise<unknown>): void };

export function announceBooking(bookingRef: string | undefined | null): void {
  if (!bookingRef) return;
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return;

  const task = fetch(`${url}/functions/v1/notify-booking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ bookingRef }),
    signal: AbortSignal.timeout(30_000),
  })
    .then(async (res) => {
      const body = await res.text();
      if (!res.ok) console.error(`notify-booking ${res.status} for ${bookingRef}: ${body.slice(0, 300)}`);
    })
    .catch((error) => console.error(`notify-booking call failed for ${bookingRef}:`, error instanceof Error ? error.message : String(error)));

  const runtime = (globalThis as { EdgeRuntime?: EdgeRuntimeLike }).EdgeRuntime;
  runtime?.waitUntil(task);
}
