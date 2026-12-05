import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, json, serviceClient } from '../_shared/booking.ts';
import { sendMail } from '../_shared/smtp.ts';
import {
  CODE_TTL_SECONDS,
  EMAIL_PATTERN,
  MAX_ATTEMPTS,
  MAX_SENDS_PER_EMAIL_PER_HOUR,
  MAX_SENDS_PER_IP_PER_HOUR,
  RESEND_AFTER_SECONDS,
  TOKEN_TTL_SECONDS,
  generateCode,
  generateToken,
  hashSecret,
  normaliseEmail,
  sameText,
  secretHash,
  verificationEmail,
} from '../_shared/emailVerification.ts';

// Customer email verification (free: sent from the cPanel mailbox over SMTP).
//   POST { action: 'send',  email }        → emails a 6-digit code
//   POST { action: 'check', email, code }  → { token } on success
// The token is sent with the booking; the booking functions refuse unverified
// emails (see assertVerifiedEmail in _shared/booking.ts).
// Deployed with verify_jwt = false (guests use it).

const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const hourAgo = () => new Date(Date.now() - 3600_000).toISOString();

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '').split(',')[0].trim().slice(0, 64) || 'unknown';
}

async function send(req: Request, email: string) {
  const supabase = serviceClient();
  const ip = clientIp(req);

  // Housekeeping: drop rows older than 2 days.
  await supabase.from('email_verifications').delete().lt('created_at', new Date(Date.now() - 2 * 86400_000).toISOString());

  const { data: recent, error } = await supabase
    .from('email_verifications')
    .select('created_at')
    .eq('email', email)
    .gte('created_at', hourAgo())
    .order('created_at', { ascending: false });
  if (error) throw error;
  const last = recent?.[0] ? new Date(recent[0].created_at).getTime() : 0;
  const wait = Math.ceil((last + RESEND_AFTER_SECONDS * 1000 - Date.now()) / 1000);
  if (wait > 0) return json({ error: `Please wait ${wait} seconds before asking for another code.`, code: 'too_soon', retryAfter: wait }, 429);
  if ((recent?.length ?? 0) >= MAX_SENDS_PER_EMAIL_PER_HOUR) {
    return json({ error: 'Too many codes requested for this email. Please try again in an hour.', code: 'rate_limited' }, 429);
  }
  const { count: ipCount, error: ipError } = await supabase
    .from('email_verifications')
    .select('id', { count: 'exact', head: true })
    .eq('ip', ip)
    .gte('created_at', hourAgo());
  if (ipError) throw ipError;
  if ((ipCount ?? 0) >= MAX_SENDS_PER_IP_PER_HOUR) {
    return json({ error: 'Too many codes requested. Please try again later.', code: 'rate_limited' }, 429);
  }

  const host = env('SMTP_HOST'), user = env('SMTP_USER'), pass = env('SMTP_PASS');
  if (!host || !user || !pass) return json({ error: 'Email is not available right now. Please try again later.', code: 'mail_unavailable' }, 503);

  const code = generateCode();
  const { data: row, error: insertError } = await supabase
    .from('email_verifications')
    .insert({
      email,
      ip,
      code_hash: await secretHash(hashSecret(), 'code', `${email}:${code}`),
      expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
    })
    .select('id')
    .single();
  if (insertError) throw insertError;

  try {
    const msg = verificationEmail(code);
    await sendMail(
      { host, port: Number(env('SMTP_PORT') || 465), user, pass, from: env('SMTP_FROM') || `RoAd RoBo's <${user}>` },
      { to: [email], ...msg },
    );
  } catch (err) {
    await supabase.from('email_verifications').delete().eq('id', row.id);
    console.error('Verification email failed:', err instanceof Error ? err.name : 'unknown');
    return json({ error: 'We could not send the code. Check the email address and try again.', code: 'send_failed' }, 502);
  }
  return json({ ok: true, expiresIn: CODE_TTL_SECONDS, resendIn: RESEND_AFTER_SECONDS });
}

async function check(email: string, code: string) {
  if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6-digit code from the email.', code: 'bad_code' }, 400);
  const supabase = serviceClient();
  const { data: row, error } = await supabase
    .from('email_verifications')
    .select('id, code_hash, attempts, expires_at, verified_at')
    .eq('email', email)
    .is('verified_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: 'This code has expired. Please request a new one.', code: 'expired' }, 400);
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    return json({ error: 'Too many wrong codes. Please request a new one.', code: 'too_many_attempts' }, 429);
  }
  const expected = await secretHash(hashSecret(), 'code', `${email}:${code}`);
  if (!sameText(expected, row.code_hash)) {
    const attempts = row.attempts + 1;
    await supabase.from('email_verifications').update({ attempts }).eq('id', row.id);
    const left = MAX_ATTEMPTS - attempts;
    return json({ error: left > 0 ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong codes. Please request a new one.', code: left > 0 ? 'wrong_code' : 'too_many_attempts' }, 400);
  }
  const token = generateToken();
  const { error: updateError } = await supabase
    .from('email_verifications')
    .update({ verified_at: new Date().toISOString(), token_hash: await secretHash(hashSecret(), 'token', token) })
    .eq('id', row.id)
    .is('verified_at', null);
  if (updateError) throw updateError;
  return json({ ok: true, token, validFor: TOKEN_TTL_SECONDS });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const email = normaliseEmail(body?.email);
    if (!EMAIL_PATTERN.test(email)) return json({ error: 'Enter a valid email address.', code: 'bad_email' }, 400);
    if (body?.action === 'send') return await send(req, email);
    if (body?.action === 'check') return await check(email, String(body?.code ?? '').trim());
    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('Email verification failed:', err instanceof Error ? `${err.name}: ${err.message}` : 'unknown');
    return json({ error: 'Email verification is unavailable. Please try again.' }, 500);
  }
});
