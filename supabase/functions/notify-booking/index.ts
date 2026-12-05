import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { serviceClient } from '../_shared/booking.ts';
import {
  type BookingNotice,
  customerEmail,
  type EmailMessage,
  locationText,
  parseEmailList,
  staffEmail,
  telegramText,
} from '../_shared/notifyMessages.ts';
import { sendMail } from '../_shared/smtp.ts';

// Sends the "booking received" notifications (all free):
//   * confirmation email to the customer   (cPanel mailbox over SMTP)
//   * alert email to staff                  (NOTIFY_STAFF_EMAILS, else site support email)
//   * Telegram alert to staff phones        (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID)
// Called only by the booking functions, after a booking is finalised for the
// first time (see _shared/notify.ts). It runs as its own function so that a
// mail or Telegram failure can never break a booking or a payment.
// Deployed with verify_jwt = false; the caller must send the service role key.
//
// Secrets (supabase secrets set ...):
//   SMTP_HOST=mail.roadrobos.com  SMTP_PORT=465  SMTP_USER=bookings@roadrobos.com
//   SMTP_PASS=...  SMTP_FROM="RoAd RoBo's <bookings@roadrobos.com>"   (optional)
//   NOTIFY_STAFF_EMAILS=ops@roadrobos.com,manager@roadrobos.com        (optional)
//   TELEGRAM_BOT_TOKEN=123:ABC  TELEGRAM_CHAT_ID=-100123,456            (optional)
// Port 587 is blocked for Supabase Edge Functions; use 465 (SSL).

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const env = (k: string) => (Deno.env.get(k) ?? '').trim();

function mailer() {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  if (!host || !user || !pass) return null;
  const cfg = { host, port: Number(env('SMTP_PORT') || 465), user, pass, from: env('SMTP_FROM') || `RoAd RoBo's <${user}>` };
  return (to: string[], msg: EmailMessage, replyTo?: string) => sendMail(cfg, { to, ...msg, replyTo });
}

async function sendTelegram(text: string) {
  const token = env('TELEGRAM_BOT_TOKEN');
  const chats = env('TELEGRAM_CHAT_ID').split(',').map((c) => c.trim()).filter(Boolean);
  if (!token || chats.length === 0) return 'skipped';
  await Promise.all(chats.map(async (chat_id) => {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }));
  return 'sent';
}

async function settle(name: string, task: () => Promise<string | void>) {
  try {
    return (await task()) ?? 'sent';
  } catch (error) {
    console.error(`notify-booking ${name} failed:`, error instanceof Error ? error.message : String(error));
    return 'failed';
  }
}

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!serviceKey || !sameSecret(token, serviceKey)) return json({ error: 'Unauthorized' }, 401);

  let bookingRef = '';
  try {
    bookingRef = String((await req.json())?.bookingRef ?? '').slice(0, 64);
  } catch { /* handled below */ }
  if (!/^BK[0-9A-Z]+$/.test(bookingRef)) return json({ error: 'Invalid bookingRef' }, 400);

  const supabase = serviceClient();
  const [{ data: row, error }, { data: site }] = await Promise.all([
    supabase
      .from('bookings')
      .select('booking_id,user_name,user_email,user_phone,vehicle_name,pickup_location,city,pickup_date,pickup_time,drop_date,drop_time,total_payable,payment_mode')
      .eq('booking_id', bookingRef)
      .maybeSingle(),
    supabase.from('site_content').select('content').eq('id', 1).maybeSingle(),
  ]);
  if (error) {
    console.error('notify-booking lookup failed:', error.message);
    return json({ error: 'Lookup failed' }, 500);
  }
  if (!row) return json({ error: 'Booking not found' }, 404);

  const b: BookingNotice = {
    bookingRef: row.booking_id,
    customerName: row.user_name || 'Customer',
    customerEmail: row.user_email || '',
    customerPhone: row.user_phone || '',
    bikeName: row.vehicle_name || 'Bike',
    pickupLocation: locationText(row.pickup_location),
    city: row.city || '',
    pickupDate: row.pickup_date || '',
    pickupTime: row.pickup_time || '',
    dropDate: row.drop_date || '',
    dropTime: row.drop_time || '',
    totalPayable: Number(row.total_payable || 0),
    paymentMode: String(row.payment_mode || 'CASH').toUpperCase(),
  };
  const contact = {
    email: String(site?.content?.contact?.email ?? ''),
    phone: String(site?.content?.contact?.phone ?? ''),
  };
  const staff = parseEmailList(env('NOTIFY_STAFF_EMAILS') || contact.email);
  const send = mailer();
  if (!send) console.warn('notify-booking: SMTP_HOST/SMTP_USER/SMTP_PASS not set, emails skipped');

  const customerTo = parseEmailList(b.customerEmail);
  const [customer, staffMail, telegram] = await Promise.all([
    settle('customer email', async () => {
      if (!send || customerTo.length === 0) return 'skipped';
      await send(customerTo, customerEmail(b, contact), contact.email || undefined);
    }),
    settle('staff email', async () => {
      if (!send || staff.length === 0) return 'skipped';
      await send(staff, staffEmail(b), customerTo[0]);
    }),
    settle('telegram', () => sendTelegram(telegramText(b))),
  ]);

  return json({ bookingRef, customer, staff: staffMail, telegram });
});
