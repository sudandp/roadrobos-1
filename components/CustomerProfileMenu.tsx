import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../src/supabaseClient';
import { signInWithGoogle } from '../src/auth';
import {
  isCustomerGoogleUser,
  readGuestBookingRecords,
  readGuestRiderProfile,
  fetchUserRiderProfile,
  fetchLiveBookings,
  clearGuestData,
  saveGuestRiderProfile,
  upsertUserRiderProfile,
  type GuestBookingSummary,
  type SavedRiderProfile,
} from '../src/utils/savedRiderProfile';
import type { Bike, BookingDetails, RiderInformation } from '../types';
import { initialSiteContent } from '../constants';
import EmailVerification, { type EmailProof } from './EmailVerification';

interface CustomerProfileMenuProps {
  isTransparent?: boolean;
  /** "Book again" opens the fleet. */
  onGoToFleet?: () => void;
  contactPhone?: string;
}

// ── small helpers ──────────────────────────────────────────────────────────
const maskPhone = (p?: string) => {
  const d = (p || '').replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `${d.slice(0, 5)}•••${d.slice(-2)}` : (p ? '•••' : '');
};
const maskEmail = (e?: string) => {
  const [user, domain] = (e || '').split('@');
  if (!user || !domain) return e || '';
  return `${user[0]}${'•'.repeat(Math.min(4, Math.max(2, user.length - 1)))}@${domain}`;
};
const toTs = (d?: string, t?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
  if (!m) return NaN;
  const tm = /^(\d{1,2}):(\d{2})/.exec(t || '') || ['', '0', '0'];
  return new Date(+m[1], +m[2] - 1, +m[3], +tm[1], +tm[2]).getTime();
};
const when = (d?: string, t?: string) => {
  const ts = toTs(d, t);
  if (Number.isNaN(ts)) return [d, t].filter(Boolean).join(' ');
  return new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
};

type Chip = { label: string; cls: string };
const statusChip = (b: GuestBookingSummary): Chip => {
  const now = Date.now();
  const s = (b.status || '').toLowerCase();
  const ended = toTs(b.dropDate, b.dropTime) < now;
  if (!b.live) return { label: 'Saved on device', cls: 'bg-slate-100 text-slate-600' };
  if (s === 'cancelled') return { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700' };
  if (s === 'completed') return { label: 'Returned', cls: 'bg-slate-100 text-slate-700' };
  if (s === 'started') return ended ? { label: 'Return overdue', cls: 'bg-amber-50 text-amber-700' } : { label: 'On rent', cls: 'bg-sky-50 text-sky-700' };
  if (ended) return { label: 'Ended', cls: 'bg-slate-100 text-slate-600' };
  return toTs(b.pickupDate, b.pickupTime) <= now
    ? { label: 'Pickup now', cls: 'bg-emerald-50 text-emerald-700' }
    : { label: 'Upcoming', cls: 'bg-emerald-50 text-emerald-700' };
};
const paymentChip = (b: GuestBookingSummary): Chip | null => {
  if ((b.status || '').toLowerCase() === 'cancelled') return null;
  if (String(b.paymentStatus).toUpperCase() === 'PAID') return { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700' };
  return b.paymentMode === 'CASH' ? { label: 'Pay at pickup', cls: 'bg-amber-50 text-amber-700' } : { label: 'Payment pending', cls: 'bg-amber-50 text-amber-700' };
};

/** Rebuilds what the thermal receipt needs from a saved / live booking. */
const toReceiptDetails = (b: GuestBookingSummary, profile: SavedRiderProfile | null): BookingDetails => {
  const total = b.totalFare || 0;
  const platformFee = b.platformFee ?? 0;
  const discount = b.discount ?? 0;
  return {
    bookingId: b.bookingId,
    bike: { name: b.bikeName, type: b.bikeType || 'Electric', images: b.bikeImage ? [b.bikeImage] : [] } as unknown as Bike,
    searchParams: { pickupLocation: b.pickupLocation || '', pickupDate: b.pickupDate, pickupTime: b.pickupTime, dropDate: b.dropDate, dropTime: b.dropTime, city: 'Bangalore' },
    user: {
      userName: b.userName || profile?.userName || '',
      contactNumber: b.contactNumber || profile?.contactNumber || '',
      emailId: b.emailId || profile?.emailId || '',
    } as RiderInformation,
    addons: { helmet: true, insurance: false },
    paymentMode: b.paymentMode === 'ONLINE' ? 'ONLINE' : 'CASH',
    baseFare: b.baseFare ?? Math.max(0, total - platformFee + discount),
    platformFee,
    totalFare: total,
    totalPayable: total,
    paymentStatus: String(b.paymentStatus).toUpperCase() === 'PAID' ? 'PAID' : 'PENDING',
    transactionId: b.transactionId || undefined,
    couponCode: b.offerCode || undefined,
    quote: b.baseFare != null ? {
      baseFare: b.baseFare, weekendSurcharge: Math.max(0, total - platformFee + discount - b.baseFare),
      discount, platformFee, totalPayable: total, offerCode: b.offerCode ?? null,
    } : undefined,
    confirmedAt: b.confirmedAt,
  };
};

const CustomerProfileMenu: React.FC<CustomerProfileMenuProps> = ({ isTransparent = false, onGoToFleet, contactPhone = initialSiteContent.contact.phone }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [profile, setProfile] = useState<SavedRiderProfile | null>(() => readGuestRiderProfile());
  const [bookings, setBookings] = useState<GuestBookingSummary[]>(() => readGuestBookingRecords());
  const [loading, setLoading] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ userName: '', contactNumber: '', alternateNumber: '', emailId: '', localAddress: '' });
  const [formProof, setFormProof] = useState<EmailProof | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadCustomerState = useCallback(async () => {
    const localProfile = readGuestRiderProfile();
    const { data } = await supabase.auth.getUser();
    const user = isCustomerGoogleUser(data?.user) ? data!.user : null;
    setGoogleUser(user);
    const accountProfile = user ? await fetchUserRiderProfile(user.id) : null;
    const p = accountProfile || localProfile;
    setProfile(p);
    setLoading(true);
    try {
      setBookings(await fetchLiveBookings(!!user, p?.contactNumber));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomerState();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { loadCustomerState(); });
    return () => subscription.unsubscribe();
  }, [loadCustomerState]);

  useEffect(() => {
    if (isOpen) loadCustomerState();
    else { setConfirmClear(false); setEditing(false); setSavedNote(null); }
  }, [isOpen, loadCustomerState]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  const displayName =
    profile?.userName ||
    googleUser?.user_metadata?.full_name ||
    googleUser?.user_metadata?.name ||
    (googleUser ? 'Rider' : 'Guest');
  const displayEmail = googleUser?.email || profile?.emailId || '';
  const avatarUrl = avatarFailed ? undefined : (googleUser?.user_metadata?.avatar_url || googleUser?.user_metadata?.picture);
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((p: string) => p[0].toUpperCase()).join('') || 'U';
  const hasProfile = !!profile && !!(profile.userName || profile.contactNumber || profile.emailId);
  const activeCount = bookings.filter(b => b.live && ['pending', 'accepted', 'started'].includes((b.status || '').toLowerCase()) && !(toTs(b.dropDate, b.dropTime) < Date.now() && b.status !== 'started')).length;
  const badgeCount = bookings.some(b => b.live) ? activeCount : bookings.length;
  const phoneDigits = contactPhone.replace(/\D/g, '');

  const handleGoogleSignIn = async () => {
    setIsConnecting(true);
    const res = await signInWithGoogle(window.location.pathname || '/');
    if (!res.success) {
      alert(res.error || 'Could not sign in with Google.');
      setIsConnecting(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setGoogleUser(null);
    setIsOpen(false);
  };

  const startEdit = () => {
    setForm({
      userName: profile?.userName || (googleUser ? displayName : ''),
      contactNumber: profile?.contactNumber || '',
      alternateNumber: profile?.alternateNumber || '',
      emailId: profile?.emailId || googleUser?.email || '',
      localAddress: profile?.localAddress || '',
    });
    setFormError(null); setSavedNote(null); setConfirmClear(false); setEditing(true);
  };

  const originalEmail = (profile?.emailId || googleUser?.email || '').trim().toLowerCase();
  const formEmail = form.emailId.trim().toLowerCase();
  const emailChanged = formEmail !== originalEmail;

  const saveEdit = async () => {
    const phone = form.contactNumber.replace(/\D/g, '');
    const alt = form.alternateNumber.replace(/\D/g, '');
    if (!form.userName.trim()) return setFormError('Enter your name.');
    if (!/^\d{10}$/.test(phone)) return setFormError('Enter a 10-digit phone number.');
    if (alt && !/^\d{10}$/.test(alt)) return setFormError('Alternate number must be 10 digits.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(formEmail)) return setFormError('Enter a valid email.');
    if (emailChanged && formProof?.email !== formEmail) return setFormError('Verify the new email first: tap "Send code".');
    const next = {
      ...(profile || {}),
      userName: form.userName.trim(),
      contactNumber: phone,
      alternateNumber: alt,
      emailId: formEmail,
      localAddress: form.localAddress.trim(),
    };
    setSaving(true); setFormError(null);
    try {
      if (googleUser) {
        const ok = await upsertUserRiderProfile(googleUser.id, next);
        if (!ok) throw new Error('save failed');
      } else {
        saveGuestRiderProfile(next);
      }
      setProfile(next);
      setEditing(false);
      setSavedNote('Details saved. They will be used for your next booking. To change an existing booking, message or call us.');
    } catch {
      setFormError('Could not save your details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    clearGuestData();
    setProfile(null);
    setBookings([]);
    setConfirmClear(false);
  };

  const handleReceipt = async (b: GuestBookingSummary) => {
    setReceiptBusy(b.bookingId);
    try {
      const { downloadBookingReceipt } = await import('../src/utils/bookingReceipt');
      await downloadBookingReceipt(toReceiptDetails(b, profile), { phone: contactPhone, email: initialSiteContent.contact.email });
    } catch (err) {
      console.error('Receipt failed', err);
      alert('Could not create the receipt. Please try again.');
    } finally {
      setReceiptBusy(null);
    }
  };

  const whatsappFor = (b: GuestBookingSummary) =>
    `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi RoAd RoBo's, I need help with my booking ${b.bookingId} (${b.bikeName}, ${when(b.pickupDate, b.pickupTime)}).`)}`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-label="My profile and bookings"
        aria-expanded={isOpen}
        className={`relative w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold transition-all border shadow-2xs ${
          googleUser
            ? 'border-emerald-400/70 bg-emerald-600 text-white hover:scale-105'
            : isTransparent
            ? 'border-white/25 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm'
            : 'border-[#EAEFF4] bg-[#F8FAFC] text-[#2A3547] hover:bg-slate-100'
        }`}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} className="w-full h-full rounded-full object-cover" />
        ) : googleUser ? (
          <span>{initials}</span>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        )}
        {badgeCount > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center" title={`${badgeCount} active booking${badgeCount === 1 ? '' : 's'}`}>
            {badgeCount}
          </span>
        ) : googleUser ? (
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white" />
        ) : null}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-[22rem] sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-[#EAEFF4] overflow-hidden z-50 text-left">
          {/* Header */}
          <div className="p-4 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0" />
              ) : (
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 ${googleUser ? 'bg-primary text-white' : 'bg-slate-200 text-slate-700'}`}>
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#2A3547] truncate">{displayName}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {googleUser ? displayEmail : hasProfile ? 'Guest · saved on this device' : 'Guest · no account needed'}
                </p>
              </div>
            </div>
            {googleUser ? (
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">Google</span>
            ) : hasProfile && !confirmClear ? (
              <button type="button" onClick={() => setConfirmClear(true)} className="shrink-0 text-[11px] font-bold text-primary hover:underline">Not you?</button>
            ) : null}
          </div>

          {confirmClear && (
            <div className="p-4 bg-amber-50 border-b border-amber-100 text-xs text-amber-900 space-y-2">
              <p><span className="font-bold">Clear your details from this device?</span> Your name, phone, address and saved bookings will be removed from this browser. Your bookings stay confirmed.</p>
              <div className="flex gap-2">
                <button type="button" onClick={handleClear} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700">Clear details</button>
                <button type="button" onClick={() => setConfirmClear(false)} className="px-3 py-1.5 rounded-lg border border-amber-300 font-bold hover:bg-amber-100">Keep</button>
              </div>
            </div>
          )}

          {/* Saved rider details (masked) */}
          <div className="p-4 border-b border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{googleUser ? 'Rider details · saved to your account' : 'Rider details · this device only'}</p>
              {!editing && <button type="button" onClick={startEdit} className="text-[11px] font-bold text-primary hover:underline">{hasProfile ? 'Edit' : 'Add details'}</button>}
            </div>
            {savedNote && !editing && <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">{savedNote}</p>}
            {editing ? (
              <div className="space-y-2 text-xs">
                {([
                  ['userName', 'Full name', 'text', 'name'],
                  ['contactNumber', 'Phone', 'tel', 'tel'],
                  ['alternateNumber', 'Alternate phone (optional)', 'tel', 'tel'],
                  ['emailId', 'Email', 'email', 'email'],
                ] as const).map(([key, label, type, auto]) => (
                  <label key={key} className="block">
                    <span className="text-slate-500">{label}</span>
                    <input type={type} autoComplete={auto} value={form[key]} maxLength={key === 'emailId' ? 160 : key === 'userName' ? 120 : 15}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      className="mt-0.5 w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary/30" />
                  </label>
                ))}
                {emailChanged && <EmailVerification email={form.emailId} onChange={setFormProof} compact />}
                <label className="block">
                  <span className="text-slate-500">Bangalore address (optional)</span>
                  <textarea rows={2} value={form.localAddress} maxLength={500}
                    onChange={e => setForm(f => ({ ...f, localAddress: e.target.value }))}
                    className="mt-0.5 w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary/30" />
                </label>
                <p className="text-[10px] text-slate-400">Changes apply to future bookings. Existing bookings keep the details they were made with.</p>
                {formError && <p className="text-[11px] text-red-600">{formError}</p>}
                <div className="flex gap-2">
                  <button type="button" onClick={saveEdit} disabled={saving} className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold hover:opacity-90 disabled:opacity-60">{saving ? 'Saving…' : 'Save'}</button>
                  <button type="button" onClick={() => setEditing(false)} disabled={saving} className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-700 hover:bg-slate-50">Cancel</button>
                </div>
              </div>
            ) : hasProfile ? (
              <div className="text-xs space-y-1 text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200/60">
                {profile!.userName && <p><span className="text-slate-400">Name:</span> <span className="font-semibold">{profile!.userName}</span></p>}
                {profile!.contactNumber && <p><span className="text-slate-400">Phone:</span> <span className="font-semibold tabular-nums">{maskPhone(profile!.contactNumber)}</span></p>}
                {(profile!.emailId || displayEmail) && <p className="truncate"><span className="text-slate-400">Email:</span> <span className="font-semibold">{maskEmail(profile!.emailId || displayEmail)}</span></p>}
                <p className="text-[10px] text-slate-400 pt-0.5">Used to fill your next booking. ID numbers are never stored on this device.</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Nothing saved yet. Your contact details fill in automatically after your first booking.</p>
            )}
          </div>

          {/* Bookings */}
          <div className="p-4 border-b border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">My bookings ({bookings.length})</p>
              {loading && <span className="text-[10px] text-slate-400">Updating…</span>}
            </div>
            {bookings.length > 0 ? (
              <div className="space-y-2 max-h-[18rem] overflow-y-auto pr-0.5">
                {bookings.map(b => {
                  const st = statusChip(b);
                  const pay = paymentChip(b);
                  return (
                    <div key={b.bookingId} className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate">{b.bikeName}</p>
                          <p className="font-mono text-[10px] text-primary truncate">{b.bookingId}</p>
                        </div>
                        <p className="font-extrabold text-slate-900 shrink-0">₹{Math.round(b.totalFare)}</p>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {b.pickupLocation || 'Bangalore'} · {when(b.pickupDate, b.pickupTime)} → {when(b.dropDate, b.dropTime)}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${st.cls}`}>{st.label}</span>
                        {pay && <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${pay.cls}`}>{pay.label}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <button type="button" onClick={() => handleReceipt(b)} disabled={receiptBusy === b.bookingId}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                          {receiptBusy === b.bookingId ? 'Preparing…' : 'Receipt'}
                        </button>
                        <a href={whatsappFor(b)} target="_blank" rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 font-bold text-emerald-700 hover:bg-emerald-100">
                          WhatsApp
                        </a>
                        <a href={`tel:+${phoneDigits}`} className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50">Call</a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No bookings yet.</p>
            )}
            {bookings.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-2">To change or cancel a booking, message or call us with your booking ID.</p>
            )}
            {onGoToFleet && (
              <button type="button" onClick={() => { setIsOpen(false); onGoToFleet(); }}
                className="mt-3 w-full py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-90">
                {bookings.length > 0 ? 'Book again' : 'Browse scooters'}
              </button>
            )}
          </div>

          {/* Account */}
          <div className="p-3 bg-[#F8FAFC]">
            {googleUser ? (
              <button type="button" onClick={handleSignOut}
                className="w-full py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200/80 transition-colors">
                Sign out
              </button>
            ) : (
              <>
                <button type="button" disabled={isConnecting} onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs shadow-2xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  <span>{isConnecting ? 'Connecting…' : 'Continue with Google'}</span>
                </button>
                <p className="text-[10px] text-slate-500 text-center mt-1.5">Sign in to see your bookings on any device.</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerProfileMenu;
