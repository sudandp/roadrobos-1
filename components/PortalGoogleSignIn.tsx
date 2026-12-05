import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../src/supabaseClient';
import { signInWithGoogle } from '../src/auth';
import type { PortalRole } from '../src/adminAccess';

// Staff sign-in with Google only. No passwords, no emails in the code:
// whoever signs in must have a role for this portal in admin_users.

export type Portal = 'admin' | 'manager';

const ROLES: Record<Portal, readonly PortalRole[]> = {
  admin: ['manager', 'super_admin'],
  manager: ['generalmanager', 'servicemanager', 'service_manager'],
};

/** Set before leaving for Google, so the app can come back to the right portal. */
export const PORTAL_PENDING_KEY = 'rr_portal_signin';

async function portalRole(userId: string, portal: Portal): Promise<PortalRole | null> {
  const { data, error } = await supabase.from('admin_users').select('role').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data || !ROLES[portal].includes(data.role as PortalRole)) return null;
  return data.role as PortalRole;
}

interface Props {
  portal: Portal;
  secondary?: React.ReactNode;
  onSignedIn: (user: User, role: PortalRole) => void;
}

const PortalGoogleSignIn: React.FC<Props> = ({ portal, secondary, onSignedIn }) => {
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const signedIn = useRef(onSignedIn);
  signedIn.current = onSignedIn;

  // Coming back from Google (or already signed in): check the account's role.
  useEffect(() => {
    let cancelled = false;
    let running = false;
    const check = async (user: User | null | undefined) => {
      if (cancelled || running) return;
      if (!user) { setChecking(false); return; }
      running = true;
      setChecking(true); setError('');
      try {
        const role = await portalRole(user.id, portal);
        if (cancelled) return;
        sessionStorage.removeItem(PORTAL_PENDING_KEY);
        if (role) { signedIn.current(user, role); return; }
        setDeniedEmail(user.email || 'This Google account');
      } catch {
        if (!cancelled) setError('Could not check your staff access. Please reload the page.');
      } finally {
        running = false;
        if (!cancelled) setChecking(false);
      }
    };
    supabase.auth.getSession().then(({ data }) => check(data.session?.user));
    // Never call Supabase inside the auth callback itself (it can stall); run it just after.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') setTimeout(() => check(session?.user), 0);
    });
    return () => { cancelled = true; subscription.unsubscribe(); };
  }, [portal]);

  const start = async () => {
    setBusy(true); setError(''); setDeniedEmail(null);
    sessionStorage.setItem(PORTAL_PENDING_KEY, portal);
    const r = await signInWithGoogle(portal === 'admin' ? '/admin-login' : '/manager-login');
    if (!r.success) {
      sessionStorage.removeItem(PORTAL_PENDING_KEY);
      setError(r.error || 'Could not open Google sign-in. Please try again.');
      setBusy(false);
    }
  };

  const useAnother = async () => {
    await supabase.auth.signOut().catch(() => {});
    setDeniedEmail(null);
    start();
  };

  return (
    <div className="space-y-3.5">
      {error && <p role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl p-3">{error}</p>}
      {deniedEmail && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl p-3 space-y-1.5">
          <p>{deniedEmail} does not have access to this portal.</p>
          <button type="button" onClick={useAnother} className="underline hover:text-rose-900">Use a different Google account</button>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button" onClick={start} disabled={busy || checking}
          className="flex-1 bg-white border border-slate-300 hover:border-slate-400 hover:bg-slate-50 text-slate-800 font-bold text-xs py-3 px-5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          {busy || checking ? (
            <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
          )}
          <span>{checking ? 'Checking…' : busy ? 'Opening Google…' : 'Sign in with Google'}</span>
        </button>
        {secondary}
      </div>
      <p className="text-[10px] text-slate-400">Only Google accounts added as staff can sign in. No passwords.</p>
    </div>
  );
};

export default PortalGoogleSignIn;
