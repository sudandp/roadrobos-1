import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, json, serviceClient } from '../_shared/booking.ts';
import {
  CODE_TTL_SECONDS,
  EMAIL_PATTERN,
  MAX_ATTEMPTS,
  MAX_SENDS_PER_EMAIL_PER_HOUR,
  RESEND_AFTER_SECONDS,
  TOKEN_TTL_SECONDS,
  generateCode,
  generateToken,
  hashSecret,
  normaliseEmail,
  sameText,
  secretHash,
} from '../_shared/emailVerification.ts';

// Free instant customer verification via Telegram Bot API:
//   1. Client calls POST { action: 'start', email } -> receives { ok: true, botUrl }
//   2. Customer opens botUrl (https://t.me/<bot>?start=<row_id>) & taps Start in Telegram
//   3. Telegram webhook sends { message: { text: '/start <row_id>', chat: { id } } } -> bot DMs 6-digit code
//   4. Client verifies code via POST { action: 'check', email, code } (or email-verify check) -> { ok: true, token }

const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const hourAgo = () => new Date(Date.now() - 3600_000).toISOString();

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '').split(',')[0].trim().slice(0, 64) || 'unknown';
}

async function sendTelegramMessage(botToken: string, chatId: number | string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Telegram sendMessage failed (${res.status}): ${body.slice(0, 120)}`);
  }
}

async function handleStart(req: Request, email: string) {
  const botToken = env('TELEGRAM_BOT_TOKEN');
  const botUsername = env('TELEGRAM_BOT_USERNAME').replace(/^@/, '');
  if (!botToken || !botUsername) {
    return json({ error: 'Telegram verification is not configured yet. Please use Email verification.', code: 'telegram_unavailable' }, 503);
  }

  const supabase = serviceClient();
  const ip = clientIp(req);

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
  if (wait > 0) {
    return json({ error: `Please wait ${wait} seconds before requesting another code.`, code: 'too_soon', retryAfter: wait }, 429);
  }
  if ((recent?.length ?? 0) >= MAX_SENDS_PER_EMAIL_PER_HOUR) {
    return json({ error: 'Too many codes requested for this email. Please try again in an hour.', code: 'rate_limited' }, 429);
  }

  const placeholderCode = generateCode();
  const { data: row, error: insertError } = await supabase
    .from('email_verifications')
    .insert({
      email,
      ip,
      code_hash: await secretHash(hashSecret(), 'code', `${email}:${placeholderCode}`),
      expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
    })
    .select('id')
    .single();
  if (insertError) throw insertError;

  return json({
    ok: true,
    botUrl: `https://telegram.me/${botUsername}?start=${encodeURIComponent(row.id)}`,
    tgAppUrl: `tg://resolve?domain=${encodeURIComponent(botUsername)}&start=${encodeURIComponent(row.id)}`,
    startCommand: `/start ${row.id}`,
    expiresIn: CODE_TTL_SECONDS,
    resendIn: RESEND_AFTER_SECONDS,
  });
}

async function handleTelegramWebhook(body: any) {
  const botToken = env('TELEGRAM_BOT_TOKEN');
  if (!botToken) return json({ ok: true });

  const message = body?.message;
  const chatId = message?.chat?.id;
  const text = String(message?.text ?? '').trim();
  if (!chatId || !text) return json({ ok: true });

  const match = /^\/start\s+([a-zA-Z0-9-]+)$/.exec(text);
  if (!match) {
    await sendTelegramMessage(
      botToken,
      chatId,
      "Welcome to <b>RoAd RoBo's Verification</b>! Please tap <b>Get code on Telegram</b> on our booking page to receive your instant verification code.",
    ).catch(() => undefined);
    return json({ ok: true });
  }

  const rowId = match[1];
  const supabase = serviceClient();
  const { data: row, error } = await supabase
    .from('email_verifications')
    .select('id, email, expires_at, verified_at')
    .eq('id', rowId)
    .maybeSingle();

  if (error || !row || row.verified_at || new Date(row.expires_at).getTime() < Date.now()) {
    await sendTelegramMessage(
      botToken,
      chatId,
      'This verification link has expired. Please return to the booking page and tap <b>Get code on Telegram</b> again.',
    ).catch(() => undefined);
    return json({ ok: true });
  }

  const code = generateCode();
  const codeHash = await secretHash(hashSecret(), 'code', `${row.email}:${code}`);
  await supabase
    .from('email_verifications')
    .update({ code_hash: codeHash, attempts: 0 })
    .eq('id', row.id);

  await sendTelegramMessage(
    botToken,
    chatId,
    `Your <b>RoAd RoBo's</b> booking verification code for <code>${row.email}</code> is:\n\n<b>${code}</b>\n\nEnter this 6-digit code on the booking page to continue. Valid for 10 minutes.`,
  );
  return json({ ok: true });
}

async function handleCheck(email: string, code: string) {
  if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6-digit code from Telegram.', code: 'bad_code' }, 400);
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
    // Telegram Bot API webhook payload
    if (body?.message || body?.update_id) {
      return await handleTelegramWebhook(body);
    }

    const email = normaliseEmail(body?.email);
    if (!EMAIL_PATTERN.test(email)) return json({ error: 'Enter a valid email address.', code: 'bad_email' }, 400);
    if (body?.action === 'start') return await handleStart(req, email);
    if (body?.action === 'check') return await handleCheck(email, String(body?.code ?? '').trim());
    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('Telegram verification failed:', err instanceof Error ? `${err.name}: ${err.message}` : 'unknown');
    return json({ error: 'Telegram verification is unavailable. Please try Email verification.' }, 500);
  }
});
