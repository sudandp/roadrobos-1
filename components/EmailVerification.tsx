import React, { useEffect, useRef, useState } from 'react';
import { emailAPI, telegramAPI } from '../src/api';
import { supabase } from '../src/supabaseClient';

// Email ownership check used before booking and when a customer changes their email.
// A verified email is remembered for this browser tab (sessionStorage) until the
// server token expires, so a refresh or going back a step doesn't ask again.

const STORE_PREFIX = 'rr_email_verified:';
const norm = (e: string) => e.trim().toLowerCase();

export type EmailProof = { email: string; token: string | null; viaAccount: boolean };

export const readStoredProof = (email: string): EmailProof | null => {
  try {
    const raw = sessionStorage.getItem(STORE_PREFIX + norm(email));
    if (!raw) return null;
    const v = JSON.parse(raw) as { token: string; until: number };
    if (!v.token || v.until < Date.now() + 60_000) return null;
    return { email: norm(email), token: v.token, viaAccount: false };
  } catch {
    return null;
  }
};

export const forgetStoredProof = (email: string) => {
  try { sessionStorage.removeItem(STORE_PREFIX + norm(email)); } catch { /* ignore */ }
};

const storeProof = (email: string, token: string, validForSeconds: number) => {
  try {
    sessionStorage.setItem(STORE_PREFIX + norm(email), JSON.stringify({ token, until: Date.now() + validForSeconds * 1000 }));
  } catch { /* ignore */ }
};

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface Props {
  email: string;
  /** Called with the proof once verified, and with null when the email changes. */
  onChange: (proof: EmailProof | null) => void;
  /** Shown above the input when the parent needs the user to verify. */
  error?: string;
  compact?: boolean;
}

const EmailVerification: React.FC<Props> = ({ email, onChange, error, compact }) => {
  const clean = norm(email || '');
  const valid = EMAIL_OK.test(clean);
  const [proof, setProof] = useState<EmailProof | null>(null);
  const [stage, setStage] = useState<'idle' | 'sending' | 'sent' | 'checking'>('idle');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [telegramBotUrl, setTelegramBotUrl] = useState<string | null>(null);
  const [telegramAppUrl, setTelegramAppUrl] = useState<string | null>(null);
  const [telegramStartCmd, setTelegramStartCmd] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [channel, setChannel] = useState<'email' | 'telegram'>('email');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Re-evaluate whenever the email changes: signed-in verified account, or a stored proof.
  useEffect(() => {
    let cancelled = false;
    setStage('idle'); setCode(''); setMessage(null);
    if (!valid) { setProof(null); onChangeRef.current(null); return; }
    const stored = readStoredProof(clean);
    if (stored) { setProof(stored); onChangeRef.current(stored); return; }
    setProof(null); onChangeRef.current(null);
    supabase.auth.getUser().then(({ data }) => {
      const u = data?.user;
      if (!cancelled && u?.email && u.email_confirmed_at && norm(u.email) === clean) {
        const p = { email: clean, token: null, viaAccount: true };
        setProof(p); onChangeRef.current(p);
      }
    });
    return () => { cancelled = true; };
  }, [clean, valid]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setChannel('email');
    setTelegramBotUrl(null);
    setTelegramAppUrl(null);
    setTelegramStartCmd(null);
    setStage('sending'); setMessage(null);
    try {
      const r = await emailAPI.sendCode(clean);
      setStage('sent'); setCooldown(r.resendIn || 45);
      setMessage(`We sent a 6-digit code to ${clean}. Check your inbox and spam folder.`);
    } catch (e: any) {
      setStage(stage === 'sent' ? 'sent' : 'idle');
      const wait = /wait (\d+) seconds/.exec(e?.message || '');
      if (wait) setCooldown(Number(wait[1]));
      setMessage(e?.message || 'Could not send the code.');
    }
  };

  const sendTelegram = async () => {
    setChannel('telegram');
    setStage('sending'); setMessage(null);
    try {
      const r = await telegramAPI.startVerification(clean);
      setTelegramBotUrl(r.botUrl);
      setTelegramAppUrl(r.tgAppUrl || null);
      setTelegramStartCmd(r.startCommand || null);
      setStage('sent'); setCooldown(r.resendIn || 45);
      // Prefer tg:// deep link so Indian ISPs blocking t.me don't reset the browser tab
      window.location.href = r.tgAppUrl || r.botUrl;
      setMessage('Tap Start in @RoadRobosVerifyBot to get your instant 6-digit code, then enter it above.');
    } catch (e: any) {
      setStage(stage === 'sent' ? 'sent' : 'idle');
      const wait = /wait (\d+) seconds/.exec(e?.message || '');
      if (wait) setCooldown(Number(wait[1]));
      setMessage(e?.message || 'Could not open Telegram verification.');
    }
  };

  const check = async () => {
    if (!/^\d{6}$/.test(code)) { setMessage(`Enter the 6-digit code from ${channel === 'telegram' ? 'Telegram' : 'the email'}.`); return; }
    setStage('checking'); setMessage(null);
    try {
      const r = channel === 'telegram'
        ? await telegramAPI.checkCode(clean, code)
        : await emailAPI.checkCode(clean, code);
      storeProof(clean, r.token, r.validFor);
      const p = { email: clean, token: r.token, viaAccount: false };
      setProof(p); onChangeRef.current(p);
      setStage('idle'); setMessage(null); setTelegramBotUrl(null);
    } catch (e: any) {
      setStage('sent');
      setMessage(e?.message || 'That code did not work.');
    }
  };

  if (!valid) return null;

  if (proof) {
    return (
      <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        {proof.viaAccount ? 'Email verified by your Google account' : 'Email verified'}
      </p>
    );
  }

  return (
    <div className={`mt-2 rounded-xl border ${error ? 'border-red-300 bg-red-50/60' : 'border-amber-200 bg-amber-50/60'} ${compact ? 'p-2.5' : 'p-3'} space-y-2`}>
      {stage === 'idle' || stage === 'sending' ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-700">{error || 'Verify this email to continue. We send your booking confirmation and receipt here.'}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={send} disabled={stage === 'sending' || cooldown > 0}
              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:opacity-90 disabled:opacity-60">
              {stage === 'sending' && channel === 'email' ? 'Sending…' : cooldown > 0 ? `Email code (${cooldown}s)` : 'Email code'}
            </button>
            <button type="button" onClick={sendTelegram} disabled={stage === 'sending' || cooldown > 0}
              className="px-3 py-1.5 rounded-lg bg-[#229ED9] text-white text-xs font-bold hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5">
              <span>✈</span>
              <span>{stage === 'sending' && channel === 'telegram' ? 'Opening…' : 'Telegram (Instant)'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="Verification code"
              value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); check(); } }}
              className="w-32 px-3 py-2 rounded-lg border border-slate-300 bg-white text-center text-lg tracking-[0.35em] font-bold focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="••••••"
            />
            <button type="button" onClick={check} disabled={stage === 'checking' || code.length !== 6}
              className="px-3 py-2 rounded-lg bg-primary text-white text-xs font-bold hover:opacity-90 disabled:opacity-60">
              {stage === 'checking' ? 'Checking…' : 'Verify'}
            </button>
            {(telegramAppUrl || telegramBotUrl) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {telegramAppUrl && (
                  <a href={telegramAppUrl}
                    className="px-3 py-2 rounded-lg bg-[#229ED9] text-white text-xs font-bold hover:opacity-90">
                    Open Telegram App ↗
                  </a>
                )}
                {telegramBotUrl && (
                  <a href={telegramBotUrl} target="_blank" rel="noopener noreferrer"
                    className="px-2.5 py-2 rounded-lg border border-[#229ED9]/40 bg-white text-[#229ED9] text-xs font-bold hover:bg-sky-50">
                    Web Link ↗
                  </a>
                )}
                {telegramStartCmd && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(telegramStartCmd);
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 2000);
                    }}
                    className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                    title="Send this to @RoadRobosVerifyBot in Telegram if links are blocked"
                  >
                    {copiedCmd ? 'Copied!' : 'Copy /start'}
                  </button>
                )}
              </div>
            )}
            <button type="button" onClick={channel === 'telegram' ? sendTelegram : send} disabled={cooldown > 0}
              className="text-xs font-semibold text-primary hover:underline disabled:text-slate-400 disabled:no-underline">
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </div>
      )}
      {message && <p className={`text-xs ${/sent a 6-digit|Tap Start in Telegram/.test(message) ? 'text-slate-600' : 'text-red-600'}`}>{message}</p>}
    </div>
  );
};

export default EmailVerification;
