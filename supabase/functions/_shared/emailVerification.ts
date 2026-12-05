// Email verification codes: a 6-digit code is emailed, and a correct code is
// exchanged for a token the booking functions accept as proof that the
// customer owns the email address. Only HMAC hashes of codes and tokens are
// stored (table public.email_verifications, server-only).

const enc = new TextEncoder();

export const CODE_TTL_SECONDS = 10 * 60;
export const TOKEN_TTL_SECONDS = 3 * 60 * 60; // long enough for a slow payment
export const RESEND_AFTER_SECONDS = 45;
export const MAX_SENDS_PER_EMAIL_PER_HOUR = 5;
export const MAX_SENDS_PER_IP_PER_HOUR = 15;
export const MAX_ATTEMPTS = 5;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const normaliseEmail = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase().slice(0, 160) : '');

/** Uniform 6-digit code (rejection sampling, no modulo bias). */
export function generateCode(): string {
  const limit = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    if (n < limit) return String(n % 1_000_000).padStart(6, '0');
  }
}

export function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** HMAC-SHA-256 hex of `purpose:value`, keyed by a server secret. */
export async function secretHash(secret: string, purpose: 'code' | 'token', value: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${purpose}:${value}`)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function sameText(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function hashSecret(): string {
  const s = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!s) throw new Error('Server secret is not configured');
  return s;
}

export function verificationEmail(code: string): { subject: string; text: string; html: string } {
  const subject = `${code} is your RoAd RoBo's verification code`;
  const text = [
    `Your RoAd RoBo's verification code is ${code}.`,
    '',
    'Enter it on the booking page to confirm your email address. The code expires in 10 minutes.',
    "If you did not request this, you can ignore this email.",
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#2a3547">
<table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #eaeff4">
<tr><td style="padding:28px 28px 8px"><p style="margin:0;font-size:18px;font-weight:bold;color:#084c3e">RoAd RoBo's</p></td></tr>
<tr><td style="padding:8px 28px"><p style="margin:0 0 12px;font-size:15px">Your verification code is</p>
<p style="margin:0 0 16px;font-size:34px;letter-spacing:8px;font-weight:bold;color:#084c3e">${code}</p>
<p style="margin:0 0 8px;font-size:14px;color:#5a6a85">Enter it on the booking page to confirm your email address. The code expires in 10 minutes.</p></td></tr>
<tr><td style="padding:8px 28px 28px"><p style="margin:0;font-size:12px;color:#7c8fac">If you did not request this, you can ignore this email.</p></td></tr>
</table></body></html>`;
  return { subject, text, html };
}
