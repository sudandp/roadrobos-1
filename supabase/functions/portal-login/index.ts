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
  generateCode,
  hashSecret,
  normaliseEmail,
  sameText,
  secretHash,
} from '../_shared/emailVerification.ts';

// Staff sign-in by emailed code. No passwords.
//   POST { action: 'send',  portal, email }        → emails a 6-digit code, but only
//        to an email that has a role for that portal in admin_users. The answer is
//        the same either way, so the form does not reveal who is staff.
//   POST { action: 'check', portal, email, code }  → { tokenHash, role }
//        The browser exchanges tokenHash for a normal Supabase session with
//        supabase.auth.verifyOtp({ token_hash, type: 'magiclink' }).
// Who is staff is decided only by admin_users; nothing is hardcoded here.
// Deployed with verify_jwt = false (the caller is not signed in yet).

const PORTAL_ROLES: Record<string, readonly string[]> = {
  admin: ['manager', 'super_admin'],
  manager: ['generalmanager', 'servicemanager', 'service_manager'],
};

const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const hourAgo = () => new Date(Date.now() - 3600_000).toISOString();
// Kept apart from customer email codes: a customer code can never sign anyone in.
const rowKey = (email: string) => `portal:${email}`;

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '').split(',')[0].trim().slice(0, 64) || 'unknown';
}

/** The staff member's user id and role for this portal, or null. */
async function portalUser(supabase: ReturnType<typeof serviceClient>, email: string, portal: string) {
  const allowed = PORTAL_ROLES[portal];
  if (!allowed) return null;
  const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data: users, error } = await supabase.from('users').select('id, email, full_name').ilike('email', pattern).limit(5);
  if (error) throw error;
  const user = (users ?? []).find((u: any) => String(u.email ?? '').toLowerCase() === email);
  if (!user) return null;
  const { data: admin, error: adminError } = await supabase.from('admin_users').select('role').eq('user_id', user.id).maybeSingle();
  if (adminError) throw adminError;
  if (!admin || !allowed.includes(admin.role)) return null;
  return { id: user.id as string, role: admin.role as string, name: (user.full_name as string | null) ?? null };
}

function loginEmail(code: string) {
  const subject = `${code} is your RoAd RoBo's staff sign-in code`;
  const text = `Your staff sign-in code is ${code}.\n\nIt works once and expires in ${CODE_TTL_SECONDS / 60} minutes.\nIf you did not try to sign in, ignore this email and tell the admin.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#0f172a">
<p style="font-size:14px;margin:0 0 12px">Your RoAd RoBo's staff sign-in code:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:0 0 16px;color:#084C3E">${code}</p>
<p style="font-size:13px;color:#475569;margin:0">It works once and expires in ${CODE_TTL_SECONDS / 60} minutes. If you did not try to sign in, ignore this email and tell the admin.</p>
</div>`;
  return { subject, text, html };
}

const SENT = { ok: true, expiresIn: CODE_TTL_SECONDS, resendIn: RESEND_AFTER_SECONDS };

async function send(req: Request, email: string, portal: string) {
  const supabase = serviceClient();
  const key = rowKey(email);
  const ip = clientIp(req);

  const { data: recent, error } = await supabase
    .from('email_verifications').select('created_at').eq('email', key).gte('created_at', hourAgo())
    .order('created_at', { ascending: false });
  if (error) throw error;
  const last = recent?.[0] ? new Date(recent[0].created_at).getTime() : 0;
  const wait = Math.ceil((last + RESEND_AFTER_SECONDS * 1000 - Date.now()) / 1000);
  if (wait > 0) return json({ error: `Please wait ${wait} seconds before asking for another code.`, code: 'too_soon', retryAfter: wait }, 429);
  if ((recent?.length ?? 0) >= MAX_SENDS_PER_EMAIL_PER_HOUR) {
    return json({ error: 'Too many codes requested. Please try again in an hour.', code: 'rate_limited' }, 429);
  }
  const { count: ipCount, error: ipError } = await supabase
    .from('email_verifications').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', hourAgo());
  if (ipError) throw ipError;
  if ((ipCount ?? 0) >= MAX_SENDS_PER_IP_PER_HOUR) return json({ error: 'Too many codes requested. Please try again later.', code: 'rate_limited' }, 429);

  const staff = await portalUser(supabase, email, portal);
  if (!staff) return json(SENT); // same answer as success

  const host = env('SMTP_HOST'), user = env('SMTP_USER'), pass = env('SMTP_PASS');
  if (!host || !user || !pass) return json({ error: 'Email is not available right now. Please try again later.', code: 'mail_unavailable' }, 503);

  const code = generateCode();
  const { data: row, error: insertError } = await supabase
    .from('email_verifications')
    .insert({
      email: key,
      ip,
      code_hash: await secretHash(hashSecret(), 'code', `${key}:${code}`),
      expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
    })
    .select('id').single();
  if (insertError) throw insertError;

  try {
    await sendMail(
      { host, port: Number(env('SMTP_PORT') || 465), user, pass, from: env('SMTP_FROM') || `RoAd RoBo's <${user}>` },
      { to: [email], ...loginEmail(code) },
    );
  } catch (err) {
    await supabase.from('email_verifications').delete().eq('id', row.id);
    console.error('Staff code email failed:', err instanceof Error ? err.name : 'unknown');
    return json({ error: 'We could not send the code. Please try again.', code: 'send_failed' }, 502);
  }
  return json(SENT);
}

async function check(email: string, portal: string, code: string) {
  if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6-digit code from the email.', code: 'bad_code' }, 400);
  const supabase = serviceClient();
  const key = rowKey(email);
  const { data: row, error } = await supabase
    .from('email_verifications')
    .select('id, code_hash, attempts, expires_at')
    .eq('email', key).is('verified_at', null)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: 'This code has expired. Please request a new one.', code: 'expired' }, 400);
  }
  if (row.attempts >= MAX_ATTEMPTS) return json({ error: 'Too many wrong codes. Please request a new one.', code: 'too_many_attempts' }, 429);

  const expected = await secretHash(hashSecret(), 'code', `${key}:${code}`);
  if (!sameText(expected, row.code_hash)) {
    const attempts = row.attempts + 1;
    await supabase.from('email_verifications').update({ attempts }).eq('id', row.id);
    const left = MAX_ATTEMPTS - attempts;
    return json({ error: left > 0 ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong codes. Please request a new one.', code: left > 0 ? 'wrong_code' : 'too_many_attempts' }, 400);
  }
  // Use the code up first, so it can never be replayed.
  const { data: used, error: useError } = await supabase
    .from('email_verifications').update({ verified_at: new Date().toISOString() })
    .eq('id', row.id).is('verified_at', null).select('id');
  if (useError) throw useError;
  if (!used?.length) return json({ error: 'This code was already used. Please request a new one.', code: 'expired' }, 400);

  // Access is checked again now: a role removed after the code was sent stops the sign-in.
  const staff = await portalUser(supabase, email, portal);
  if (!staff) return json({ error: 'This account does not have access to this portal.', code: 'no_access' }, 403);

  const { data: link, error: linkError } = await supabase.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkError || !link?.properties?.hashed_token) throw linkError ?? new Error('no sign-in token');
  if (link.user?.id !== staff.id) return json({ error: 'This account does not have access to this portal.', code: 'no_access' }, 403);

  return json({ ok: true, tokenHash: link.properties.hashed_token, role: staff.role });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const email = normaliseEmail(body?.email);
    const portal = String(body?.portal ?? '');
    if (!EMAIL_PATTERN.test(email)) return json({ error: 'Enter a valid email address.', code: 'bad_email' }, 400);
    if (!PORTAL_ROLES[portal]) return json({ error: 'Unknown portal' }, 400);
    if (body?.action === 'send') return await send(req, email, portal);
    if (body?.action === 'check') return await check(email, portal, String(body?.code ?? '').trim());
    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('Portal sign-in failed:', err instanceof Error ? `${err.name}: ${err.message}` : 'unknown');
    return json({ error: 'Sign-in is unavailable. Please try again.' }, 500);
  }
});
