import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { type Bike, type SearchParams, type BookingDetails, type Offer, type RiderInformation, COMPANY_INFO } from '../types';
import { ArrowRightIcon, CheckCircleIcon, CreditCardIcon, DocumentTextIcon, UserCircleIcon, XIcon, ShieldCheckIcon, CameraIcon } from './icons/Icons';
import { calculateFare, getDeposit } from '../src/utils/pricing';
import { uploadBookingDocuments } from '../src/utils/fileUpload';
import api, { paymentAPI, type ServerQuote } from '../src/api';
import { supabase } from '../src/supabaseClient'; // Import supabase directly
import { RAZORPAY_KEY_ID } from '../constants';
import CameraCapture from './CameraCapture';
import { trackConversionEvent } from '../src/utils/analytics';
import EmailVerification, { forgetStoredProof, type EmailProof } from './EmailVerification';
import { type ParsedDocumentData, type OcrDocType } from '../src/utils/ocrEngine';
import { addressLocality } from '../src/utils/ocrParse';
import { signInWithGoogle } from '../src/auth';
import {
  readGuestRiderProfile,
  saveGuestRiderProfile,
  clearGuestRiderProfile,
  fetchUserRiderProfile,
  upsertUserRiderProfile,
  isCustomerGoogleUser,
} from '../src/utils/savedRiderProfile';

const DocumentScanner = React.lazy(() => import('./DocumentScanner'));
const loadOcrEngine = () => import('../src/utils/ocrEngine');

type DocType = 'Aadhaar' | 'PAN';
type DocSlot = 'Aadhaar' | 'AadhaarBack' | 'PAN' | 'LocalProof';
type NameSource = 'AadhaarQR' | 'PAN' | 'AadhaarOCR';
const SOURCE_RANK: Record<NameSource, number> = { AadhaarOCR: 1, PAN: 2, AadhaarQR: 3 };
type OcrStatus = {
  status: 'idle' | 'reading' | 'done' | 'failed';
  message?: string;
  progress?: number;            // 0–100 while reading
  data?: ParsedDocumentData;    // what was extracted (also kept on failure when available)
  errorDetail?: string;         // technical reason when reading failed
};
const MAX_DOC_BYTES = 10 * 1024 * 1024;

// Live panel showing exactly what was read from one uploaded card
const ExtractedDataModal: React.FC<{ title: string; ocr: OcrStatus; onClose: () => void }> = ({ title, ocr, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const d = ocr.data;
  const rows: { label: string; value?: string; note?: React.ReactNode }[] = d ? [
    { label: 'Name', value: d.userName },
    {
      label: d.documentType === 'PAN' ? 'PAN number' : 'Aadhaar number',
      value: d.idNumber ? (d.documentType === 'Aadhaar' ? d.idNumber.replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3') : d.idNumber) : undefined,
      note: d.documentType === 'Aadhaar' && d.idNumber
        ? <>
            {d.idChecksumValid
              ? <span className="text-emerald-700">✓ valid Aadhaar checksum</span>
              : <span className="text-amber-700">⚠ checksum failed — please verify</span>}
            {d.qr?.numberMatchesQr === true && <span className="block text-emerald-700">✓ last 4 digits match the QR code</span>}
            {d.qr?.numberMatchesQr === false && <span className="block text-red-600">✗ does not match the QR code (…{d.qr.uidLast4}) — please verify</span>}
          </>
        : d.qr?.uidLast4 ? <span className="text-gray-500">QR shows number ending …{d.qr.uidLast4}</span> : undefined,
    },
    { label: 'Date of birth', value: d.dob },
    ...(d.qr?.gender ? [{ label: 'Gender', value: d.qr.gender }] : []),
    { label: 'Address', value: d.address },
  ] : [];

  return (
    <div className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${title} — extracted data`}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Extracted data</p>
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full hover:bg-gray-100 text-gray-500 text-xl leading-none">×</button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {ocr.status === 'reading' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-primary mb-1.5">
                <span>Reading card on your device…</span>
                <span>{ocr.progress ?? 0}%</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${ocr.progress ?? 0}%` }} />
              </div>
            </div>
          )}

          {ocr.status !== 'reading' && !d && (
            <div className="space-y-2">
              <p className="text-sm text-amber-700">{ocr.message || 'No data could be read from this card.'}</p>
              {ocr.errorDetail && (
                <p className="text-xs font-mono bg-gray-50 border border-gray-100 rounded-lg p-2 text-gray-600 break-words">Reason: {ocr.errorDetail}</p>
              )}
            </div>
          )}
          {ocr.status === 'failed' && d && (
            <p className="text-sm text-amber-700">No name, number or address could be found in the text below. A sharper photo of the card itself (not a screenshot of the whole page) usually fixes this.</p>
          )}

          {d && (
            <>
              {d.documentType === 'Aadhaar' && (
                d.qr
                  ? <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                      <span aria-hidden="true">▣</span>
                      <span><strong>Read from the Aadhaar QR code</strong> — name, date of birth{d.qr.gender ? ', gender' : ''} and address are exactly as issued by UIDAI.</span>
                    </div>
                  : <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-600">
                      No QR code found on this image — details were read from the printed text. For best results, include the QR code in the photo.
                    </div>
              )}
              <dl className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                {rows.map(r => (
                  <div key={r.label} className="grid grid-cols-3 gap-3 px-4 py-3">
                    <dt className="text-xs font-semibold text-gray-500 pt-0.5">{r.label}</dt>
                    <dd className="col-span-2 text-sm">
                      {r.value
                        ? <span className="font-semibold text-gray-900 break-words">{r.value}</span>
                        : <span className="text-gray-400 italic">Not found</span>}
                      {r.note && <div className="text-xs mt-0.5">{r.note}</div>}
                    </dd>
                  </div>
                ))}
                <div className="grid grid-cols-3 gap-3 px-4 py-3">
                  <dt className="text-xs font-semibold text-gray-500 pt-0.5">{d.qr ? 'Accuracy (QR)' : 'Read accuracy'}</dt>
                  <dd className="col-span-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full ${d.confidence >= 80 ? 'bg-emerald-500' : d.confidence >= 60 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${d.confidence}%` }} />
                      </div>
                      <span className="text-xs font-semibold text-gray-700">{d.confidence}%</span>
                    </div>
                    {d.confidence < 60 && <p className="text-xs text-amber-700 mt-1">Low — a sharper, well-lit photo will read better.</p>}
                  </dd>
                </div>
              </dl>

              {d.lowResolution && (
                <p className="text-xs p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                  This image is only {d.imageSize?.width}×{d.imageSize?.height} pixels, so small print (name, date of birth, address) is too tiny to read reliably.
                  Upload a clear phone photo of the card, or the e-Aadhaar PDF downloaded from UIDAI.
                </p>
              )}
              {d.rawLines && d.rawLines.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer text-sm font-semibold text-primary select-none">
                    Text read from the card ({d.rawLines.length} lines)
                  </summary>
                  <pre className="mt-2 p-3 bg-gray-50 border border-gray-100 rounded-lg text-xs text-gray-700 whitespace-pre-wrap break-words max-h-60 overflow-y-auto font-mono">{d.rawLines.join('\n')}</pre>
                  <p className="text-[11px] text-gray-400 mt-1"># = word skipped because it was unclear (often Hindi text).</p>
                </details>
              )}
            </>
          )}

          <p className="text-[11px] text-gray-400">Read on your device — the card image is not sent anywhere for reading.</p>
        </div>
      </div>
    </div>
  );
};

// Compact upload tile: choose file or take a photo, then shows preview + read status
const DocumentUpload: React.FC<{
  label: string;
  hint?: string;
  required?: boolean;
  idPrefix: string;
  file: File | null;
  ocr: OcrStatus;
  error?: string;
  onFile: (file: File | null) => void;
}> = ({ label, hint, required = true, idPrefix, file, ocr, error, onFile }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [showData, setShowData] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const nativeCameraRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFile(e.target.files?.[0] ?? null);
    e.target.value = ''; // allow re-selecting the same file
  };
  const btn = 'flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold border transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-primary/40';

  return (
    <div>
      <p className="block text-sm font-medium text-gray-700 mb-2">{label}{required ? ' *' : ' (optional)'}</p>
      <div className={`rounded-xl border-2 border-dashed p-3 transition-colors ${error ? 'border-red-400 bg-red-50/40' : file ? 'border-emerald-300 bg-emerald-50/40' : 'border-gray-300 bg-gray-50 hover:border-primary'}`}>
        {file ? (
          <div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 shrink-0 rounded-lg bg-white border border-gray-200 overflow-hidden flex items-center justify-center">
                {preview
                  ? <img src={preview} alt={`${label} preview`} className="w-full h-full object-cover" />
                  : <span className="text-[10px] font-bold text-red-600">PDF</span>}
              </div>
              <p className="min-w-0 flex-1 text-sm font-semibold text-gray-800 truncate" title={file.name}>{file.name}</p>
              <button
                type="button"
                onClick={() => setShowData(true)}
                className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-primary hover:bg-primary hover:text-white border border-primary/30 transition-colors"
                aria-label={`View data extracted from ${label}`}
                title="View extracted data"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
              </button>
              <button
                type="button"
                onClick={() => onFile(null)}
                className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-red-50 hover:text-red-600 border border-gray-200 transition-colors"
                aria-label={`Remove ${label}`}
                title="Remove"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {/* Status — full width under the file row */}
            <div className="mt-2 text-xs leading-snug">
              {ocr.status === 'reading' && (
                <div>
                  <div className="flex justify-between text-primary font-medium mb-1">
                    <span>Reading card…</span><span>{ocr.progress ?? 0}%</span>
                  </div>
                  <div className="h-1.5 bg-white rounded-full overflow-hidden border border-emerald-100">
                    <div className="h-full bg-primary transition-all duration-300" style={{ width: `${ocr.progress ?? 0}%` }} />
                  </div>
                </div>
              )}
              {ocr.status === 'done' && <p className="text-emerald-700">✓ {ocr.message}</p>}
              {ocr.status === 'failed' && <p className="text-amber-700">{ocr.message}</p>}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <label className={`${btn} bg-white border-primary text-primary hover:bg-primary hover:text-white`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 8l-4-4m0 0L8 8m4-4v12" /></svg>
              Upload
              <input id={`${idPrefix}-upload`} type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={pick} />
            </label>
            {/* Opens the in-page camera; falls back to the device's native camera picker if unavailable */}
            <button type="button" onClick={() => setShowCamera(true)} className={`${btn} bg-white border-gray-300 text-gray-700 hover:border-primary hover:text-primary`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              Take Photo
            </button>
            <input ref={nativeCameraRef} id={`${idPrefix}-camera`} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={pick} />
          </div>
        )}
      </div>
      {error
        ? <p className="text-red-500 text-xs mt-1">⚠️ {error}</p>
        : !file && <p className="text-xs text-gray-400 mt-1">{hint ? `${hint} · ` : ''}PDF, JPG or PNG · max 10MB</p>}
      {showData && file && <ExtractedDataModal title={label} ocr={ocr} onClose={() => setShowData(false)} />}
      {showCamera && (
        <CameraCapture
          title={label}
          onCapture={f => onFile(f)}
          onClose={() => setShowCamera(false)}
          onFallback={() => nativeCameraRef.current?.click()}
        />
      )}
    </div>
  );
};

interface BookingPageProps {
  bookingDetails: Omit<BookingDetails, 'user' | 'bookingId' | 'transactionId'>;
  onConfirmBooking: (details: Omit<BookingDetails, 'bookingId' | 'transactionId'>, usedCouponCode?: string) => void;
  onBack: () => void;
  offers: Offer[];
  usedCoupons: string[];
  /** Called when the server says the bike was just booked by someone else. */
  onBikeUnavailable?: () => void;
}

const ScooterGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg className={className} viewBox="0 0 48 32" fill="none" aria-hidden="true">
    {/* Speed streaks */}
    <path d="M1 19H7M3 23H8" stroke="#13DEB9" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
    {/* Rear & front wheels */}
    <circle cx="13" cy="24" r="5" fill="#052D24" stroke="#13DEB9" strokeWidth="2" />
    <circle cx="13" cy="24" r="1.6" fill="#FFFFFF" />
    <circle cx="37" cy="24" r="5" fill="#052D24" stroke="#13DEB9" strokeWidth="2" />
    <circle cx="37" cy="24" r="1.6" fill="#FFFFFF" />
    {/* Scooter body */}
    <path
      d="M11 22C11 17.5 14.5 15 19.5 15H24L27.5 21H34L30.5 10.5H27.5"
      stroke="#084C3E"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 19.5C13.5 16.5 16.5 15 20.5 15H24.5L27 21H12.5Z"
      fill="#084C3E"
    />
    {/* Seat */}
    <path d="M14.5 13.5H21.5" stroke="#052D24" strokeWidth="3.2" strokeLinecap="round" />
    {/* Handlebar & headlight */}
    <path d="M27.5 10.5H32.5" stroke="#052D24" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="34.5" cy="12" r="2" fill="#13DEB9" />
  </svg>
);

const ProgressIndicator: React.FC<{ step: number }> = ({ step }) => {
  const steps = [
    { name: 'Ride Summary', num: 1 },
    { name: 'Rider Details & KYC', num: 2 },
    { name: 'Payment & Confirm', num: 3 },
  ];
  const clampedStep = Math.min(Math.max(step, 0), steps.length - 1);
  const progressPct = (clampedStep / (steps.length - 1)) * 100;

  return (
    <nav aria-label="Booking Progress" className="max-w-2xl mx-auto">
      {/* Vehicle riding lane */}
      <div className="relative h-9 mb-1">
        <div className="absolute inset-y-0 left-[16.6667%] right-[16.6667%]">
          <motion.div
            className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
            initial={false}
            animate={{ left: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 110, damping: 18 }}
          >
            <motion.div
              animate={{ y: [0, -2, 0] }}
              transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
              className="drop-shadow-[0_4px_8px_rgba(8,76,62,0.22)]"
            >
              <ScooterGlyph className="w-9 h-7 sm:w-10 sm:h-8" />
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Road track + 3 checkpoints */}
      <div className="relative grid grid-cols-3 items-start">
        {/* Track background (center of checkpoint 1 to center of checkpoint 3) */}
        <div className="absolute top-5 left-[16.6667%] right-[16.6667%] h-2 -translate-y-1/2 rounded-full bg-slate-100 border border-slate-200/80 overflow-hidden z-0">
          {/* Road center dashed line */}
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-dashed border-slate-300/80" />
          {/* Completed road fill */}
          <motion.div
            className="relative h-full rounded-full bg-gradient-to-r from-[#084C3E] via-emerald-600 to-[#13DEB9]"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 110, damping: 18 }}
          />
        </div>

        {steps.map((s, index) => {
          const isCompleted = index < step;
          const isCurrent = index === step;
          return (
            <div key={s.name} className="relative z-10 flex flex-col items-center text-center px-1">
              <div className="relative flex items-center justify-center">
                {isCurrent && (
                  <span
                    className="absolute w-12 h-12 rounded-full bg-emerald-400/20 animate-ping"
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  initial={false}
                  animate={{
                    scale: isCurrent ? 1.1 : isCompleted ? 1.04 : 1,
                  }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-sm transition-colors duration-300 ${
                    isCompleted
                      ? 'bg-[#084C3E] text-white ring-4 ring-emerald-500/15 shadow-emerald-900/20'
                      : isCurrent
                      ? 'bg-white border-2 border-[#084C3E] text-[#084C3E] ring-4 ring-[#084C3E]/15 font-black'
                      : 'bg-white border-2 border-[#EAEFF4] text-[#7C8FAC]'
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {isCompleted ? (
                      <motion.svg
                        key="check"
                        initial={{ scale: 0, rotate: -20 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                        className="w-4 h-4 text-[#13DEB9]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 13l4 4L19 7" />
                      </motion.svg>
                    ) : (
                      <motion.span
                        key="num"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        {s.num}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>

              <span
                className={`mt-2.5 text-xs font-bold leading-tight transition-colors ${
                  isCurrent ? 'text-[#084C3E]' : isCompleted ? 'text-[#2A3547]' : 'text-[#7C8FAC]'
                }`}
              >
                {s.name}
              </span>

              <span
                className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all ${
                  isCompleted
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                    : isCurrent
                    ? 'bg-[#084C3E]/10 text-[#084C3E] border border-[#084C3E]/20'
                    : 'text-slate-400'
                }`}
              >
                {isCompleted ? '✓ Verified' : isCurrent ? 'In Progress' : 'Pending'}
              </span>
            </div>
          );
        })}
      </div>
    </nav>
  );
};



const getVehicleCategory = (bike: Bike) => {
  if (bike.type === 'Electric' || bike.type === 'Scooter') return 'Scooter';
  if (bike.type === 'Gear') return 'Motorcycle';
  return 'Superbike';
};

const getVehicleColor = (bike: Bike) => bike.name.match(/\(([^)]+)\)\s*$/)?.[1] || '';

const BOOKING_DRAFT_KEY = 'rr_booking_draft';
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

interface BookingDraft {
  bikeId: number;
  step: number;
  savedAt: number;
  riderInfo: Partial<RiderInformation>;
  localAddressDiffers: boolean;
  termsAccepted: boolean;
  documentsAcknowledged: boolean;
  couponCode: string;
  appliedCoupon: Offer | null;
  discount: number;
}

const readBookingDraft = (bikeId: number): BookingDraft | null => {
  try {
    const raw = localStorage.getItem(BOOKING_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as BookingDraft;
    if (!draft || draft.bikeId !== bikeId || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
};

const clearBookingDraft = () => {
  try {
    localStorage.removeItem(BOOKING_DRAFT_KEY);
  } catch {
    // ignore
  }
};

const BookingPage: React.FC<BookingPageProps> = ({ bookingDetails, onConfirmBooking, onBack, offers, usedCoupons, onBikeUnavailable }) => {
  const bikeTaken = (message: string) => /no longer available|booked by someone else/i.test(message || '');
  const { bike, searchParams, addons, totalFare } = bookingDetails;
  const [initialDraft] = useState<BookingDraft | null>(() => readBookingDraft(bike.id));
  const [savedGuestProfile] = useState(() => readGuestRiderProfile());
  const [restoredFromInterrupt, setRestoredFromInterrupt] = useState<boolean>(() => Boolean(initialDraft && initialDraft.step >= 1));
  const [prefilledFromSaved, setPrefilledFromSaved] = useState<boolean>(() => Boolean(!initialDraft?.riderInfo?.userName && savedGuestProfile?.userName));
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [isGoogleConnecting, setIsGoogleConnecting] = useState(false);
  // Browser security prevents persisting File objects across refreshes; if user was on payment (step 2), return to KYC (step 1) with all text fields intact.
  const [step, setStep] = useState(() => (initialDraft ? Math.min(initialDraft.step, 1) : 0));
  // Proof that the customer owns the email (code by email, or their verified Google account).
  const [emailProof, setEmailProof] = useState<EmailProof | null>(null);
  const emailRejected = (message: string) => /verify your email/i.test(message || '');
  const handleEmailRejected = () => {
    forgetStoredProof(riderInfo.emailId || '');
    setEmailProof(null);
    setErrors(prev => ({ ...prev, emailVerify: 'Please verify your email again to finish the booking.' }));
    setStep(1);
  };

  // Each step is a new screen: start it at the top (with the progress bar visible),
  // otherwise the shorter payment step opens scrolled down at the footer.
  const firstStepRender = useRef(true);
  useEffect(() => {
    if (firstStepRender.current) { firstStepRender.current = false; return; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  // Enhanced rider information state (auto-fills from draft -> saved guest profile -> Google account)
  const [riderInfo, setRiderInfo] = useState<Partial<RiderInformation>>(() => ({
    applicationNumber: '',
    userName: '',
    contactNumber: '',
    alternateNumber: '',
    emailId: '',
    localAddress: '',
    localAddressProof: '',
    permanentAddress: '',
    permanentAddressProof: 'Aadhaar Card',
    aadhaarDocument: '',
    aadhaarNumber: '',
    panCardDocument: '',
    panNumber: '',
    deliveryExecutive: false,
    deliveryId: '',
    ...((initialDraft?.riderInfo?.userName ? initialDraft.riderInfo : savedGuestProfile) || {}),
    rentalPeriodCommencementDate: searchParams.pickupDate,
    startedDate: searchParams.pickupDate,
    returnDate: searchParams.dropDate,
    vehicleName: bike.name,
    vehicleType: bike.type,
    vehicleCategory: getVehicleCategory(bike),
    vehicleColor: getVehicleColor(bike),
    vehicleIdNumber: ''
  }));

  // If signed in with Google (not an internal admin session), load saved rider_information from Supabase
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      const authUser = data?.user;
      if (!active || !isCustomerGoogleUser(authUser)) return;
      setGoogleUserEmail(authUser!.email || authUser!.user_metadata?.email || 'Connected');
      const accountProfile = await fetchUserRiderProfile(authUser!.id);
      if (!active) return;
      setRiderInfo(prev => ({
        ...prev,
        userName: prev.userName || accountProfile?.userName || authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
        contactNumber: prev.contactNumber || accountProfile?.contactNumber || '',
        alternateNumber: prev.alternateNumber || accountProfile?.alternateNumber || '',
        emailId: prev.emailId || accountProfile?.emailId || authUser.email || '',
        localAddress: prev.localAddress || accountProfile?.localAddress || '',
        localAddressProof: prev.localAddressProof || accountProfile?.localAddressProof || '',
        permanentAddress: prev.permanentAddress || accountProfile?.permanentAddress || '',
        permanentAddressProof: prev.permanentAddressProof || accountProfile?.permanentAddressProof || 'Aadhaar Card',
        aadhaarNumber: prev.aadhaarNumber || accountProfile?.aadhaarNumber || '',
        panNumber: prev.panNumber || accountProfile?.panNumber || '',
        deliveryExecutive: prev.deliveryExecutive ?? accountProfile?.deliveryExecutive ?? false,
        deliveryId: prev.deliveryId || accountProfile?.deliveryId || '',
      }));
      if (accountProfile?.userName) {
        setPrefilledFromSaved(true);
      }
    });
    return () => { active = false; };
  }, []);

  const [applicationNumber, setApplicationNumber] = useState('');
  const [loadingAppNumber, setLoadingAppNumber] = useState(false);

  const [drivingLicenceFile, setDrivingLicenceFile] = useState<File | null>(null);
  const [aadhaarFile, setAadhaarFile] = useState<File | null>(null);
  const [aadhaarBackFile, setAadhaarBackFile] = useState<File | null>(null);
  const [localProofFile, setLocalProofFile] = useState<File | null>(null);
  const [panCardFile, setPanCardFile] = useState<File | null>(null);
  // A Bangalore address on the Aadhaar doubles as the local address (the Aadhaar is the proof).
  // Otherwise — or if the customer says they live elsewhere now — a local address and proof are required.
  const [localAddressDiffers, setLocalAddressDiffers] = useState(() => initialDraft?.localAddressDiffers ?? false);
  const aadhaarLocality = (riderInfo.permanentAddressProof || 'Aadhaar Card') === 'Aadhaar Card' && aadhaarFile
    ? addressLocality(riderInfo.permanentAddress)
    : 'unknown';
  const useAadhaarAsLocal = aadhaarLocality === 'bangalore' && !localAddressDiffers;
  const effectiveLocal = useAadhaarAsLocal
    ? { address: riderInfo.permanentAddress, proofType: 'Aadhaar Card', proofFile: undefined }
    : { address: riderInfo.localAddress, proofType: riderInfo.localAddressProof || undefined, proofFile: localProofFile || undefined };

  const [termsAccepted, setTermsAccepted] = useState(() => initialDraft?.termsAccepted ?? false);
  const [documentsAcknowledged, setDocumentsAcknowledged] = useState(() => initialDraft?.documentsAcknowledged ?? false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Coupon state
  const [couponCode, setCouponCode] = useState(() => initialDraft?.couponCode ?? '');
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Offer | null>(() => initialDraft?.appliedCoupon ?? null);
  const [discount, setDiscount] = useState(() => initialDraft?.discount ?? 0);

  // Auto-save booking draft so interruptions (refresh / tab switch / network drop) don't wipe entered details
  useEffect(() => {
    try {
      const draft: BookingDraft = {
        bikeId: bike.id,
        step,
        savedAt: Date.now(),
        // ID numbers are never kept in the browser; they come back from the documents.
        riderInfo: { ...riderInfo, aadhaarNumber: '', panNumber: '' },
        localAddressDiffers,
        termsAccepted,
        documentsAcknowledged,
        couponCode,
        appliedCoupon,
        discount,
      };
      localStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota / privacy mode errors
    }
  }, [bike.id, step, riderInfo, localAddressDiffers, termsAccepted, documentsAcknowledged, couponCode, appliedCoupon, discount]);

  // Pricing calculation
  const onlineFareDetails = calculateFare({
    bike,
    pickupDate: searchParams.pickupDate,
    pickupTime: searchParams.pickupTime,
    dropDate: searchParams.dropDate,
    dropTime: searchParams.dropTime,
    addons,
    paymentMode: 'ONLINE'
  });

  // Derived totals with discount applied
  const baseTotal = onlineFareDetails.baseFare + onlineFareDetails.addonsCost;
  const subtotalAfterDiscount = Math.max(0, baseTotal - discount);

  // Platform fee: 2% of BASE TOTAL (before discount)
  // This ensures we collect the fee even if the coupon gives 100% off.
  const platformFee = Number((baseTotal * 0.02).toFixed(2));

  // Final total (same for both online and cash)
  const totalPayable = subtotalAfterDiscount + platformFee;


  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'CASH'>('ONLINE');

  // Fetch logged-in user on mount
  useEffect(() => {
    const fetchUser = async () => {
      try {
        // Direct Supabase call to avoid potential api.auth issue
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setRiderInfo(prev => ({
            ...prev,
            userId: user.id,
            emailId: user.email || prev.emailId,
            userName: user.user_metadata?.full_name || prev.userName,
            contactNumber: user.user_metadata?.phone || prev.contactNumber
          }));
        }
      } catch (err) {
        console.log('User not logged in or fetch failed', err);
      }
    };
    fetchUser();
  }, []);

  // Generate application number when entering Step 2 (local generation instead of API call)
  useEffect(() => {
    if (step === 1 && !applicationNumber && !loadingAppNumber) {
      setLoadingAppNumber(true);

      // Generate application number locally with sequential increment
      // Format: RR'S + 4 digits (e.g., RR'S 0059)
      // Logic: Start at 59, increase significantly (random 20-100) on each new app
      const STORAGE_KEY = 'roadrobos_app_number';
      const lastNum = parseInt(localStorage.getItem(STORAGE_KEY) || '59', 10);

      // Calculate next number with significant jump
      const increment = Math.floor(Math.random() * 80) + 20; // Jump between 20 and 100
      const nextNum = lastNum + increment;

      // Save for next time
      localStorage.setItem(STORAGE_KEY, nextNum.toString());

      // Format with padding
      const paddedNum = nextNum.toString().padStart(4, '0');
      const newAppNumber = `RR'S ${paddedNum}`;

      setApplicationNumber(newAppNumber);
      setRiderInfo(prev => ({ ...prev, applicationNumber: newAppNumber }));
      setLoadingAppNumber(false);
    }
  }, [step, applicationNumber, loadingAppNumber]);

  const handleRiderInfoChange = (field: keyof RiderInformation, value: any) => {
    setRiderInfo(prev => ({ ...prev, [field]: value }));
  };

  // ---- Upload → read card → auto-fill ----
  const riderInfoRef = useRef(riderInfo);
  riderInfoRef.current = riderInfo;
  const ocrRunId = useRef<Record<DocSlot, number>>({ Aadhaar: 0, AadhaarBack: 0, PAN: 0, LocalProof: 0 });
  const autoFilledName = useRef<{ value?: string; source?: NameSource }>({});
  const autoFilledAddress = useRef<{ value?: string; fromQr?: boolean }>({});
  const autoFilledLocalAddress = useRef<string | undefined>(undefined);
  const [ocrState, setOcrState] = useState<Record<DocSlot, OcrStatus>>({
    Aadhaar: { status: 'idle' },
    AadhaarBack: { status: 'idle' },
    PAN: { status: 'idle' },
    LocalProof: { status: 'idle' },
  });

  const handleDocumentFile = async (slot: DocSlot, file: File | null) => {
    const isBack = slot === 'AadhaarBack';
    const isLocalProof = slot === 'LocalProof';
    // Local address proof: use the Aadhaar parser if the customer picked Aadhaar as proof, else the generic bill/agreement parser
    const type: OcrDocType = slot === 'PAN' ? 'PAN'
      : isLocalProof ? (riderInfoRef.current.localAddressProof === 'Aadhaar Card' ? 'Aadhaar' : 'AddressProof')
      : 'Aadhaar';
    const errorKey = slot === 'Aadhaar' ? 'aadhaarDocument' : slot === 'AadhaarBack' ? 'aadhaarBackDocument'
      : isLocalProof ? 'localAddressProofDocument' : 'panCardDocument';
    const setFile = slot === 'Aadhaar' ? setAadhaarFile : slot === 'AadhaarBack' ? setAadhaarBackFile
      : isLocalProof ? setLocalProofFile : setPanCardFile;
    const isRiderDocField = slot === 'Aadhaar' || slot === 'PAN'; // these have a matching riderInfo field
    const runId = ++ocrRunId.current[slot]; // ignore results from an earlier, replaced file

    if (!file) {
      setFile(null);
      if (isRiderDocField) handleRiderInfoChange(errorKey as keyof RiderInformation, '');
      setOcrState(s => ({ ...s, [slot]: { status: 'idle' } }));
      return;
    }

    const okType = ['application/pdf', 'image/jpeg', 'image/png'].includes(file.type);
    if (!okType || file.size > MAX_DOC_BYTES) {
      setErrors(e => ({ ...e, [errorKey]: !okType ? 'Please upload a PDF, JPG or PNG file.' : 'File is larger than 10MB. Please upload a smaller file.' }));
      return;
    }

    setFile(file);
    if (isRiderDocField) handleRiderInfoChange(errorKey as keyof RiderInformation, file.name);
    setErrors(e => { const { [errorKey]: _removed, ...rest } = e; return rest; });
    setOcrState(s => ({ ...s, [slot]: { status: 'reading', progress: 0 } }));

    try {
      const { performOCR } = await loadOcrEngine();
      const data = await performOCR(file, type, p => {
        if (runId !== ocrRunId.current[slot]) return;
        setOcrState(s => (s[slot].status === 'reading' ? { ...s, [slot]: { ...s[slot], progress: p } } : s));
      });
      if (runId !== ocrRunId.current[slot]) return;

      const current = riderInfoRef.current;

      // Local address proof only fills the Local Address (never replaces what the customer typed)
      if (isLocalProof) {
        const localAddr = data.address?.trim();
        const localIsOurs = !!current.localAddress && current.localAddress === autoFilledLocalAddress.current;
        const canFill = !!localAddr && (!current.localAddress?.trim() || localIsOurs) && localAddr !== current.localAddress;
        if (canFill) {
          setRiderInfo(prev => ({ ...prev, localAddress: localAddr }));
          autoFilledLocalAddress.current = localAddr;
          setErrors(e => { const { localAddress: _r, ...rest } = e; return rest; });
        }
        const sizeNote = data.lowResolution
          ? ` Image is too small to read (${data.imageSize?.width}×${data.imageSize?.height}) — upload a clearer photo or the PDF.`
          : '';
        const outside = !!localAddr && addressLocality(localAddr) === 'outside';
        setOcrState(s => ({
          ...s,
          [slot]: {
            status: outside ? 'failed' : 'done',
            data,
            message: outside ? 'The address on this document is outside Bangalore — please upload a proof of your Bangalore address.'
              : canFill ? 'Filled local address — please check.'
              : localAddr ? 'Uploaded. Address found — your typed address was kept.'
              : `Uploaded. Address not found — please type it.${sizeNote}`,
          },
        }));
        return;
      }

      const updates: Partial<RiderInformation> = {};
      const filled: string[] = [];
      const name = data.userName?.trim();
      const id = data.idNumber || '';

      // Only fill fields that are empty or invalid — never overwrite what the customer typed
      if (type === 'Aadhaar' && /^\d{12}$/.test(id) && !/^\d{12}$/.test(current.aadhaarNumber || '')) {
        updates.aadhaarNumber = id; filled.push('Aadhaar number');
      }
      if (type === 'PAN' && /^[A-Z]{5}\d{4}[A-Z]$/.test(id) && !/^[A-Z]{5}\d{4}[A-Z]$/.test(current.panNumber || '')) {
        updates.panNumber = id; filled.push('PAN number');
      }
      // Source reliability: Aadhaar QR (exact UIDAI data) > PAN (English-only print) > Aadhaar OCR.
      // A better source replaces a value WE auto-filled earlier; a value the customer typed is never replaced.
      const source: NameSource = data.qr ? 'AadhaarQR' : type === 'PAN' ? 'PAN' : 'AadhaarOCR';
      const nameIsOurs = !!current.userName && current.userName === autoFilledName.current.value;
      const nameUpgrade = nameIsOurs && SOURCE_RANK[source] > SOURCE_RANK[autoFilledName.current.source || 'AadhaarOCR'];
      // The back of the card has no printed name, so only trust a back-side name when it came from the QR
      if ((!isBack || data.qr) && name && (!current.userName?.trim() || nameUpgrade) && name !== current.userName) {
        updates.userName = name; filled.push('name');
        autoFilledName.current = { value: name, source };
      }
      const address = data.address?.trim();
      const addressIsOurs = !!current.permanentAddress && current.permanentAddress === autoFilledAddress.current.value;
      const addressUpgrade = addressIsOurs && !!data.qr && !autoFilledAddress.current.fromQr;
      if (type === 'Aadhaar' && address && (!current.permanentAddress?.trim() || addressUpgrade) && address !== current.permanentAddress) {
        updates.permanentAddress = address; filled.push('permanent address');
        autoFilledAddress.current = { value: address, fromQr: !!data.qr };
      }

      if (filled.length) {
        setRiderInfo(prev => ({ ...prev, ...updates }));
        setErrors(e => {
          const next = { ...e };
          Object.keys(updates).forEach(k => delete next[k]);
          return next;
        });
      }
      const addressMissing = !updates.permanentAddress && !current.permanentAddress?.trim();
      // Tell the customer straight away whether a separate local address proof will be needed
      const locality = updates.permanentAddress ? addressLocality(updates.permanentAddress) : 'unknown';
      const addressHint = locality === 'bangalore' ? ' Bangalore address — no local proof needed.'
        : locality === 'outside' ? ' Address is outside Bangalore — add your local address and proof below.'
        : !addressMissing ? ''
        : isBack ? ' Address not found — please type it in Permanent Address.'
        : slot === 'Aadhaar' && !aadhaarBackFile ? ' Add the back side for address.'
        : '';
      const panHint = type === 'PAN' && !updates.panNumber && !/^[A-Z]{5}\d{4}[A-Z]$/.test(current.panNumber || '')
        ? ' PAN number not found — please type it.'
        : '';
      const nameHint = !isBack && !updates.userName && !current.userName?.trim()
        ? ' Name not found — please type it.'
        : '';
      // Tiny screenshots (e.g. 253×169) can't hold readable name/address text — say so plainly
      const sizeHint = data.lowResolution && (nameHint || addressHint || panHint)
        ? ` Image is very small (${data.imageSize?.width}×${data.imageSize?.height}) — a clearer photo or the e-Aadhaar PDF will read better.`
        : '';
      setOcrState(s => ({
        ...s,
        [slot]: {
          status: 'done',
          data,
          message: filled.length
            ? `Filled ${filled.join(', ')}.${panHint}${nameHint}${addressHint}${sizeHint}`
            : `Uploaded.${panHint}${nameHint}${addressHint}${sizeHint}`,
        },
      }));
    } catch (err: any) {
      if (runId !== ocrRunId.current[slot]) return;
      const code = err?.message;
      setOcrState(s => ({
        ...s,
        [slot]: {
          status: 'failed',
          data: err?.partial,
          errorDetail: err?.detail,
          message: code === 'NO_FIELDS_FOUND'
            ? 'Uploaded. No details found on this image — tap 👁 to see what was read.'
            : code === 'OCR_UNAVAILABLE'
              ? 'Uploaded. Auto-fill unavailable right now — please type the details.'
              : 'Uploaded, but reading failed — tap 👁 for details, or type them.',
        },
      }));
    }
  };

  // Front + back are stored as one image in the existing Aadhaar document slot (no DB change needed)
  const getAadhaarUploadFile = async (): Promise<File | undefined> => {
    if (!aadhaarFile) return undefined;
    if (aadhaarFile.type === 'application/pdf') return aadhaarFile;
    if (!aadhaarBackFile) return aadhaarFile;
    try {
      const { combineDocumentSides } = await loadOcrEngine();
      return await combineDocumentSides(aadhaarFile, aadhaarBackFile);
    } catch {
      throw new Error('Could not prepare both sides of your Aadhaar card. Please upload the images again.');
    }
  };

  const handleScannerData = (data: Partial<ParsedDocumentData>, file?: File) => {
    setRiderInfo(prev => ({
      ...prev,
      userName: data.userName || prev.userName,
      aadhaarNumber: data.documentType === 'Aadhaar' ? (data.idNumber || prev.aadhaarNumber) : prev.aadhaarNumber,
      panNumber: data.documentType === 'PAN' ? (data.idNumber || prev.panNumber) : prev.panNumber,
      permanentAddress: data.address || prev.permanentAddress,
    }));

    if (file) {
      if (data.documentType === 'Aadhaar') setAadhaarFile(file);
      else if (data.documentType === 'PAN') setPanCardFile(file);
    }
  };

  const handleApplyCoupon = () => {
    setCouponError('');
    const coupon = offers.find(o => o.code?.toLowerCase() === couponCode.toLowerCase());

    if (!coupon || coupon.status === 'Disabled') {
      setCouponError('Invalid or expired coupon code.');
      return;
    }

    if (usedCoupons.includes(coupon.code!)) {
      setCouponError('You have already used this coupon for this session.');
      return;
    }

    // Same expiry rule as the server (valid through the end of that day, IST).
    // Minimum-booking and city rules are enforced by the server at checkout.
    const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(coupon.validityDate?.trim() || '') && coupon.validityDate.trim() < todayIst) {
      setCouponError('This coupon has expired.');
      return;
    }

    let discountAmount = 0;

    // Use baseTotal for calculation to ensure it matches the displayed fare
    if (coupon.discountPercent) {
      discountAmount = (baseTotal * coupon.discountPercent) / 100;
    } else if (coupon.flatAmount) {
      discountAmount = coupon.flatAmount;
    }

    setAppliedCoupon(coupon);
    setDiscount(discountAmount);
    setCouponCode('');
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setDiscount(0);
    setCouponError('');
  };

  const validateStep1 = () => {
    setStep(1);
  };

  const validateStep2 = () => {
    const newErrors: { [key: string]: string } = {};

    // Required fields validation
    if (!riderInfo.userName) newErrors.userName = 'Name is required.';
    if (!riderInfo.contactNumber || !/^\d{10}$/.test(riderInfo.contactNumber)) newErrors.contactNumber = 'A valid 10-digit contact number is required.';
    if (riderInfo.alternateNumber && !/^\d{10}$/.test(riderInfo.alternateNumber)) newErrors.alternateNumber = 'Alternate number must be 10 digits.';
    if (!riderInfo.emailId || !/\S+@\S+\.\S+/.test(riderInfo.emailId)) newErrors.emailId = 'A valid email is required.';
    else if (!emailProof || emailProof.email !== riderInfo.emailId.trim().toLowerCase()) newErrors.emailVerify = 'Verify your email before continuing: tap "Send code" below the email field.';
    if (!riderInfo.permanentAddress?.trim()) newErrors.permanentAddress = 'Permanent address is required.';
    if (!useAadhaarAsLocal) {
      if (!riderInfo.localAddress?.trim()) newErrors.localAddress = 'Your current Bangalore address is required.';
      else if (addressLocality(riderInfo.localAddress) === 'outside') newErrors.localAddress = 'Local address must be in Bangalore (PIN 560xxx).';
      if (!riderInfo.localAddressProof) newErrors.localAddressProof = 'Select the type of local address proof.';
      else if (!localProofFile) newErrors.localAddressProofDocument = `Upload your ${riderInfo.localAddressProof} showing your Bangalore address.`;
    }

    // Aadhaar Validation
    if (!riderInfo.aadhaarNumber) {
      newErrors.aadhaarNumber = 'Aadhaar number is required.';
    } else if (!/^\d{12}$/.test(riderInfo.aadhaarNumber)) {
      newErrors.aadhaarNumber = 'Invalid Aadhaar number (must be 12 digits).';
    }
    if (!aadhaarFile) newErrors.aadhaarDocument = 'Aadhaar card front side is required.';
    // e-Aadhaar PDFs already contain both sides; photos need the back too
    if (aadhaarFile && aadhaarFile.type !== 'application/pdf' && !aadhaarBackFile) {
      newErrors.aadhaarBackDocument = 'Aadhaar card back side is required.';
    }

    // PAN Validation
    if (!riderInfo.panNumber) {
      newErrors.panNumber = 'PAN number is required.';
    } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(riderInfo.panNumber.toUpperCase())) {
      newErrors.panNumber = 'Invalid PAN format (e.g., ABCDE1234F).';
    }
    if (!panCardFile) newErrors.panCardDocument = 'PAN card document is required.';
    // Driving License - Only required for non-electric vehicles
    if (bike.type !== 'Electric' && !drivingLicenceFile) {
      newErrors.document = 'Please upload your driving licence.';
    }
    if (!termsAccepted) newErrors.terms = 'You must accept the terms and conditions.';
    if (!documentsAcknowledged) newErrors.documents = 'You must acknowledge the document submission requirement.';

    setErrors(newErrors);
    if (Object.keys(newErrors).length === 0) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      // Scroll to the first field with an error so the user immediately sees what is missing
      requestAnimationFrame(() => {
        const firstErrorEl = document.querySelector('.border-red-500, [data-error-banner="true"]');
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  };

  const loadRazorpayScript = (src: string) => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => {
        resolve(true);
      };
      script.onerror = () => {
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  const handleOnlinePayment = async () => {
    trackConversionEvent('add_payment_info', { payment_type: 'ONLINE', item_id: bike.id, item_name: bike.name, currency: 'INR', value: totalPayable });
    setIsProcessing(true);
    try {
      // 1. Load Razorpay SDK
      const scriptLoaded = await loadRazorpayScript('https://checkout.razorpay.com/v1/checkout.js');
      if (!scriptLoaded) {
        throw new Error('Razorpay SDK failed to load. Please check your internet connection.');
      }

      // 2. Upload documents to Supabase Storage
      const documentUrls = await uploadBookingDocuments({
        aadhaar: await getAadhaarUploadFile(),
        pan: panCardFile || undefined,
        license: bike.type !== 'Electric' ? (drivingLicenceFile || undefined) : undefined,
        localAddressProof: effectiveLocal.proofFile
      });

      // 3. Map frontend riderInfo to backend expected format  
      const apiUser = {
        userId: (riderInfo as any).userId,
        userName: riderInfo.userName,
        emailId: riderInfo.emailId,
        contactNumber: riderInfo.contactNumber,
        altContactNumber: riderInfo.alternateNumber,
        address: effectiveLocal.address,
        idCardType: 'Aadhaar Card',
        idCardNumber: riderInfo.aadhaarNumber,
        // Add document URLs
        aadhaarDocumentUrl: documentUrls.aadhaarUrl,
        localAddressProof: effectiveLocal.proofType,
        permanentAddress: riderInfo.permanentAddress,
        permanentAddressProof: riderInfo.permanentAddressProof || 'Aadhaar Card',
        localAddressProofDocumentUrl: documentUrls.localAddressProofUrl,
        panDocumentUrl: documentUrls.panUrl,
        licenseDocumentUrl: documentUrls.licenseUrl
      };

      // 2. The server prices the booking from database tariffs and creates the
      // Razorpay order for that amount. Prices shown on this page are display only.
      const data = await api.booking.initiate({
        bikeId: bike.id,
        searchParams,
        user: apiUser,
        addons,
        couponCode: appliedCoupon?.code || null,
        emailToken: emailProof?.token ?? null
      });

      const { bookingId, razorpayOrderId, amount, currency } = data;
      const quote: ServerQuote = data.quote;

      // 3. Initialize Razorpay Checkout
      const options = {
        key: data.key || RAZORPAY_KEY_ID, // same key the server used to create the order
        amount: amount, // Amount in paise
        currency: currency,
        name: "RoAd RoBo's",
        description: `${bike.name} • ${searchParams.pickupLocation || 'Bangalore'}`,
        image: `${window.location.origin}/logo-mark.png`,
        order_id: razorpayOrderId,
        handler: async function (response: any) {
          try {
            // 4. Server confirms the payment with Razorpay and creates the booking.
            const verifyResponse = await paymentAPI.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyResponse.success) {
              saveGuestRiderProfile(riderInfo);
              supabase.auth.getUser().then(({ data }) => {
                if (isCustomerGoogleUser(data?.user)) upsertUserRiderProfile(data!.user!.id, riderInfo);
              });
              clearBookingDraft();
              onConfirmBooking({
                ...bookingDetails,
                baseFare: quote.baseFare,
                platformFee: quote.platformFee,
                totalPayable: quote.totalPayable,
                totalFare: quote.totalPayable,
                quote,
                couponCode: quote.offerCode || undefined,
                confirmedAt: new Date().toISOString(),
                paymentMode: 'ONLINE',
                paymentStatus: 'PAID',
                // Use IDs from the final verification response
                bookingId: verifyResponse.bookingId || bookingId,
                transactionId: response.razorpay_payment_id,
                user: riderInfo as RiderInformation
              } as any, appliedCoupon?.code);
            } else {
              // Show actual error from backend
              const errorMsg = verifyResponse.error || 'Payment verification failed';
              const errorDetails = verifyResponse.details ? `\n\nDetails: ${verifyResponse.details}` : '';
              throw new Error(errorMsg + errorDetails);
            }
          } catch (err: any) {
            console.error('Payment verification error:', err);
            alert(`Payment verification failed:\n${err.message}\n\nPlease contact support with your payment details if money was deducted.`);
            if (bikeTaken(err.message)) onBikeUnavailable?.();
          }
        },
        prefill: {
          name: riderInfo.userName,
          email: riderInfo.emailId,
          contact: riderInfo.contactNumber
        },
        notes: {
          booking_id: bookingId,
          bike_name: bike.name,
          pickup_location: searchParams.pickupLocation || 'Bangalore'
        },
        modal: {
          confirm_close: true
        },
        theme: {
          color: '#084C3E',
          backdrop_color: 'rgba(5, 45, 36, 0.72)'
        }
      };

      const paymentObject = new (window as any).Razorpay(options);
      paymentObject.open();

    } catch (error: any) {
      console.error('Online payment error:', error);
      alert(`Payment failed: ${error.message}`);
      if (bikeTaken(error.message)) onBikeUnavailable?.();
      if (emailRejected(error.message)) handleEmailRejected();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCashBooking = async () => {
    trackConversionEvent('add_payment_info', { payment_type: 'CASH', item_id: bike.id, item_name: bike.name, currency: 'INR', value: totalPayable });
    setIsProcessing(true);
    try {
      // STEP 1: Upload documents to Supabase Storage
      const documentUrls = await uploadBookingDocuments({
        aadhaar: await getAadhaarUploadFile(),
        pan: panCardFile || undefined,
        license: bike.type !== 'Electric' ? (drivingLicenceFile || undefined) : undefined,
        localAddressProof: effectiveLocal.proofFile
      });

      // STEP 2: Map frontend riderInfo to backend expected format
      const apiUser = {
        ...riderInfo,
        userId: (riderInfo as any).userId,
        altContactNumber: riderInfo.alternateNumber,
        address: effectiveLocal.address,
        location: searchParams.city || 'Bangalore',
        idCardType: 'Aadhaar Card',
        idCardNumber: riderInfo.aadhaarNumber,
        licenseNumber: 'See Upload',
        rentalPeriodCommencementDate: riderInfo.rentalPeriodCommencementDate,
        // Add document URLs
        aadhaarDocumentUrl: documentUrls.aadhaarUrl,
        localAddressProof: effectiveLocal.proofType,
        permanentAddress: riderInfo.permanentAddress,
        permanentAddressProof: riderInfo.permanentAddressProof || 'Aadhaar Card',
        localAddressProofDocumentUrl: documentUrls.localAddressProofUrl,
        panDocumentUrl: documentUrls.panUrl,
        licenseDocumentUrl: documentUrls.licenseUrl
      };

      // The server calculates the amount due at pickup (including any coupon).
      const data = await api.booking.createCash({
        bikeId: bike.id,
        searchParams,
        user: apiUser,
        addons,
        couponCode: appliedCoupon?.code || null,
        emailToken: emailProof?.token ?? null
      });
      const quote: ServerQuote = data.quote;

      // Success
      saveGuestRiderProfile(riderInfo);
      supabase.auth.getUser().then(({ data }) => {
        if (isCustomerGoogleUser(data?.user)) upsertUserRiderProfile(data!.user!.id, riderInfo);
      });
      clearBookingDraft();
      onConfirmBooking({
        ...bookingDetails,
        baseFare: quote.baseFare,
        platformFee: quote.platformFee,
        totalPayable: quote.totalPayable,
        totalFare: quote.totalPayable,
        quote,
        couponCode: quote.offerCode || undefined,
        confirmedAt: new Date().toISOString(),
        paymentMode: 'CASH',
        paymentStatus: 'PENDING',
        bookingId: data.bookingId,
        // For cash bookings, generate or use backend provided transaction/booking ID as ref
        transactionId: `CASH-${data.bookingId}`,
        user: riderInfo as RiderInformation
      } as any, appliedCoupon?.code);

    } catch (error: any) {
      console.error('Cash booking error:', error);
      alert(`Booking failed: ${error.message}`);
      if (bikeTaken(error.message)) onBikeUnavailable?.();
      if (emailRejected(error.message)) handleEmailRejected();
    } finally {
      setIsProcessing(false);
    }
  };

  const formatDate = (dateStr: string, timeStr: string) => {
    if (!dateStr || !timeStr) return 'N/A';
    const date = new Date(`${dateStr}T${timeStr}`);
    return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true });
  };

  const inputClasses = (hasError: boolean) =>
    `mt-1 block w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus disabled:bg-gray-100 disabled:cursor-not-allowed ${hasError ? 'border-error' : 'border-input'}`;

  return (
    <>
      <div className="bg-[#F4F7FB] min-h-screen py-12">


        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#EAEFF4] shadow-[0_10px_35px_-5px_rgba(0,0,0,0.05)] mb-8">
            <ProgressIndicator step={step} />
          </div>

          {step === 0 && (
            <div className="bg-white p-8 rounded-3xl border border-[#EAEFF4] shadow-[0_10px_35px_-5px_rgba(0,0,0,0.05)]">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#EAEFF4]">
                <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm">
                  1
                </div>
                <h2 className="text-xl font-extrabold text-[#2A3547]">Confirm Your Booking Summary</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center">
                    <img src={bike.images[0]} alt={bike.name} className="w-full h-48 object-contain" />
                  </div>
                  <h3 className="text-xl font-extrabold text-[#2A3547] mt-4">{bike.name}</h3>
                  <p className="text-xs font-semibold text-[#7C8FAC] mt-0.5">{bike.specs.cc} • {bike.type} • {bike.specs.transmission}</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-lg">Trip Details</h4>
                    {searchParams.pickupLocation && (
                      <p className="text-gray-700 flex items-center gap-2 mb-2">
                        <svg className="w-5 h-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <strong>Pickup Location:</strong> {searchParams.pickupLocation}
                      </p>
                    )}
                    <p className="text-gray-700"><strong>Pickup:</strong> {formatDate(searchParams.pickupDate, searchParams.pickupTime)}</p>
                    <p className="text-gray-700"><strong>Drop-off:</strong> {formatDate(searchParams.dropDate, searchParams.dropTime)}</p>
                  </div>

                  {/* Coupon Section */}
                  <div className="border-t pt-4">
                    <label htmlFor="coupon" className="font-semibold text-lg mb-2 block">Apply Coupon</label>
                    {appliedCoupon ? (
                      <div className="flex items-center justify-between bg-green-50 text-green-800 p-3 rounded-lg">
                        <span className="font-semibold">Applied: {appliedCoupon.code}</span>
                        <button onClick={handleRemoveCoupon} className="font-bold text-lg">&times;</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          id="coupon"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="Enter coupon code"
                          className="w-full p-2 bg-white border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus"
                        />
                        <button onClick={handleApplyCoupon} className="bg-secondary text-white font-semibold px-5 py-2 rounded-xl hover:bg-opacity-90 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 shadow-md hover:shadow-lg">Apply</button>
                      </div>
                    )}
                    {couponError && <p className="text-error text-sm mt-1">{couponError}</p>}
                  </div>

                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-lg mb-2">Fare Breakdown</h4>
                    <div className="space-y-1 text-gray-700">
                      <div className="flex justify-between"><span>Base Fare</span><span>₹{onlineFareDetails.baseFare.toFixed(2)}</span></div>
                      {addons.helmet && <div className="flex justify-between"><span>Extra Helmet</span><span className="text-green-600 font-semibold">Included</span></div>}
                      {addons.insurance && <div className="flex justify-between"><span>Insurance</span><span className="text-green-600 font-semibold">Included</span></div>}
                      {discount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>- ₹{discount.toFixed(2)}</span></div>}
                      <div className="flex justify-between text-gray-600 text-sm"><span>Platform Fee (2%)</span><span>₹{platformFee.toFixed(2)}</span></div>

                      <div className="flex justify-between font-bold text-lg border-t pt-2 mt-2"><span>Total Payable</span><span>₹{totalPayable.toFixed(2)}</span></div>
                    </div>
                    <p className="text-sm text-gray-500 mt-2">A deposit of ₹{getDeposit(bike)} will be collected at pickup.</p>

                    {/* Payment Fee Notice */}
                    <div className="mt-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 p-4 rounded-xl">
                      <div className="flex items-start gap-3">
                        <div className="bg-blue-100 p-2 rounded-lg flex-shrink-0">
                          <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <h4 className="text-sm font-bold text-blue-900 mb-1 flex items-center gap-1">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                            </svg>
                            Platform Fee Information
                          </h4>
                          <p className="text-xs text-blue-800 leading-relaxed">A <span className="font-bold">2% platform fee</span> applies to all website bookings to support our service operations.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {Object.keys(errors).length > 0 && (
                <div data-error-banner="true" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <p className="font-bold mb-1">Please complete the highlighted fields before continuing:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {Object.values(errors).slice(0, 4).map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-8 flex justify-between items-center">
                <button onClick={onBack} className="text-primary font-semibold hover:underline"> &larr; Back to Details</button>
                <button onClick={validateStep1} className="bg-secondary text-white font-bold py-3 px-8 rounded-xl hover:bg-opacity-90 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 shadow-md hover:shadow-lg flex items-center gap-2">
                  Proceed to Details <ArrowRightIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="bg-white p-8 rounded-xl shadow-md">
              {restoredFromInterrupt && (
                <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-900">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white font-bold">✓</span>
                    <div>
                      <p className="font-bold">Your booking details were restored</p>
                      <p className="text-emerald-800/80 mt-0.5">All your form fields are saved. Only your KYC document photos need to be re-attached before payment.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRestoredFromInterrupt(false)}
                    className="self-start sm:self-center text-[11px] font-bold text-emerald-800 hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-3 text-xs">
                {googleUserEmail ? (
                  <div className="flex items-center gap-2.5 text-emerald-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white font-bold">✓</span>
                    <span>
                      Signed in with Google (<span className="font-semibold">{googleUserEmail}</span>) — your saved details are auto-filled.
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="text-slate-700">
                      <span className="font-bold text-[#2A3547]">
                        {prefilledFromSaved ? '✓ Previous guest details auto-filled.' : 'Booking as guest — no account required.'}
                      </span>{' '}
                      <span className="text-slate-500">Sign in with Google to save &amp; auto-fill across devices.</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {prefilledFromSaved && (
                        <button
                          type="button"
                          onClick={() => {
                            clearGuestRiderProfile();
                            setPrefilledFromSaved(false);
                            setRiderInfo(prev => ({
                              ...prev,
                              userName: '',
                              contactNumber: '',
                              alternateNumber: '',
                              emailId: '',
                              localAddress: '',
                              permanentAddress: '',
                              aadhaarNumber: '',
                              panNumber: '',
                              deliveryExecutive: false,
                              deliveryId: '',
                            }));
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-200/70"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isGoogleConnecting}
                        onClick={async () => {
                          setIsGoogleConnecting(true);
                          const res = await signInWithGoogle('/booking');
                          if (!res.success) {
                            alert(res.error || 'Could not start Google sign-in.');
                            setIsGoogleConnecting(false);
                          }
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px] shadow-2xs transition-colors disabled:opacity-60"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        <span>{isGoogleConnecting ? 'Connecting…' : 'Continue with Google'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-heading font-extrabold uppercase tracking-widest">Step 2: Rider Information</h2>
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-bold hover:bg-opacity-90 hover:shadow-md transition-all duration-300"
                >
                  <DocumentTextIcon className="w-5 h-5" />
                  Auto-fill with Scan
                </button>
              </div>

              {/* Company Information Banner */}
              <div className="mb-8 bg-gradient-to-r from-primary to-secondary p-6 rounded-xl shadow-lg text-white">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <svg className="w-12 h-12 text-white opacity-90" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold mb-3">{COMPANY_INFO.name}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      <div className="flex items-start gap-2">
                        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <div>
                          <p className="font-semibold">Registered Office:</p>
                          <p className="opacity-90 leading-relaxed whitespace-pre-line">{COMPANY_INFO.address}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <div>
                          <p className="font-semibold">GST Number:</p>
                          <p className="opacity-90 font-mono tracking-wide">{COMPANY_INFO.gstNumber}</p>
                          <p className="font-semibold mt-2">Udyam Number:</p>
                          <p className="opacity-90 font-mono tracking-wide">UDYAM-KR-03-0583439</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Application Number */}
              <div className="mb-6 p-4 bg-blue-50 border-l-4 border-blue-500 rounded-lg">
                <div className="flex items-center gap-3">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <div className="flex-1">
                    <label className="block text-sm font-semibold text-blue-900 mb-1">Application Number</label>
                    <input
                      type="text"
                      value={applicationNumber || "Generating..."}
                      disabled
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-gray-800 font-mono text-lg font-semibold cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* ID Documents Upload Section */}
              <div className="p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border-l-4 border-yellow-500 rounded-lg mb-4 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <h4 className="font-semibold text-yellow-900">Secure Document Verification</h4>
                </div>
                <p className="text-sm text-yellow-800">Upload your Aadhaar and PAN — we'll read them on your device and fill in your details. Please check them before continuing. When you book, the documents are encrypted on the server before storage and can be opened only by authorized staff.</p>
              </div>

              {/* Upload first — we read the card and fill the details below */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <DocumentUpload
                  label="Aadhaar — Front"
                  hint="Side with photo, name & number"
                  idPrefix="aadhaar"
                  file={aadhaarFile}
                  ocr={ocrState.Aadhaar}
                  error={errors.aadhaarDocument}
                  onFile={f => handleDocumentFile('Aadhaar', f)}
                />
                <DocumentUpload
                  label="Aadhaar — Back"
                  hint="Side with your address"
                  required={!(aadhaarFile && aadhaarFile.type === 'application/pdf')}
                  idPrefix="aadhaar-back"
                  file={aadhaarBackFile}
                  ocr={ocrState.AadhaarBack}
                  error={errors.aadhaarBackDocument}
                  onFile={f => handleDocumentFile('AadhaarBack', f)}
                />
                <DocumentUpload
                  label="PAN Card"
                  hint="Front side with name & PAN"
                  idPrefix="pancard"
                  file={panCardFile}
                  ocr={ocrState.PAN}
                  error={errors.panCardDocument}
                  onFile={f => handleDocumentFile('PAN', f)}
                />
              </div>
              {aadhaarFile?.type === 'application/pdf' && (
                <p className="text-xs text-gray-500 -mt-2">e-Aadhaar PDF already includes both sides — the back is optional.</p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Aadhaar Section */}
                <div className="space-y-4">
                  <div>
                    <label htmlFor="aadhaarNumber" className="block text-sm font-medium text-gray-700 mb-1">Aadhaar Number *</label>
                    <input
                      type="text"
                      id="aadhaarNumber"
                      value={riderInfo.aadhaarNumber || ''}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 12);
                        handleRiderInfoChange('aadhaarNumber', val);
                      }}
                      placeholder="12-digit Aadhaar Number"
                      className={inputClasses(!!errors.aadhaarNumber)}
                    />
                    {errors.aadhaarNumber && <p className="text-red-500 text-xs mt-1">{errors.aadhaarNumber}</p>}
                  </div>

                </div>

                {/* PAN Section */}
                <div className="space-y-4">
                  <div>
                    <label htmlFor="panNumber" className="block text-sm font-medium text-gray-700 mb-1">PAN Number *</label>
                    <input
                      type="text"
                      id="panNumber"
                      value={riderInfo.panNumber || ''}
                      onChange={e => {
                        const val = e.target.value.toUpperCase().slice(0, 10);
                        handleRiderInfoChange('panNumber', val);
                      }}
                      placeholder="ABCDE1234F"
                      className={inputClasses(!!errors.panNumber)}
                    />
                    {errors.panNumber && <p className="text-red-500 text-xs mt-1">{errors.panNumber}</p>}
                  </div>

                </div>
              </div>

              {/* Personal Information Section */}
              <div className="space-y-4 mb-8">
                <div className="flex items-center gap-2 border-b-2 border-primary pb-2 mb-4">
                  <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <h3 className="text-lg font-bold text-gray-900">Personal Information</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="userName" className="block text-sm font-medium text-gray-700">Full Name *</label>
                    <input
                      type="text"
                      id="userName"
                      value={riderInfo.userName || ''}
                      onChange={e => handleRiderInfoChange('userName', e.target.value)}
                      className={inputClasses(!!errors.userName)}
                    />
                    {errors.userName && <p className="text-red-500 text-xs mt-1">{errors.userName}</p>}
                  </div>
                  <div>
                    <label htmlFor="contactNumber" className="block text-sm font-medium text-gray-700">Contact Number *</label>
                    <input
                      type="tel"
                      id="contactNumber"
                      value={riderInfo.contactNumber || ''}
                      onChange={e => handleRiderInfoChange('contactNumber', e.target.value)}
                      className={inputClasses(!!errors.contactNumber)}
                      placeholder="10-digit phone number"
                    />
                    {errors.contactNumber && <p className="text-red-500 text-xs mt-1">{errors.contactNumber}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="alternateNumber" className="block text-sm font-medium text-gray-700">Alternate Number</label>
                    <input
                      type="tel"
                      id="alternateNumber"
                      value={riderInfo.alternateNumber || ''}
                      onChange={e => handleRiderInfoChange('alternateNumber', e.target.value)}
                      className={inputClasses(!!errors.alternateNumber)}
                      placeholder="10-digit phone number"
                    />
                    {errors.alternateNumber && <p className="text-red-500 text-xs mt-1">{errors.alternateNumber}</p>}
                  </div>
                  <div>
                    <label htmlFor="emailId" className="block text-sm font-medium text-gray-700">Email ID *</label>
                    <input
                      type="email"
                      id="emailId"
                      value={riderInfo.emailId || ''}
                      onChange={e => handleRiderInfoChange('emailId', e.target.value)}
                      className={inputClasses(!!errors.emailId || !!errors.emailVerify)}
                    />
                    {errors.emailId && <p className="text-red-500 text-xs mt-1">{errors.emailId}</p>}
                    <EmailVerification
                      email={riderInfo.emailId || ''}
                      error={errors.emailVerify}
                      onChange={proof => {
                        setEmailProof(proof);
                        if (proof) setErrors(prev => { const { emailVerify: _e, ...rest } = prev; return rest; });
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="permanentAddress" className="block text-sm font-medium text-gray-700">Permanent Address (as on Aadhaar) *</label>
                    <textarea
                      id="permanentAddress"
                      rows={3}
                      value={riderInfo.permanentAddress || ''}
                      onChange={e => handleRiderInfoChange('permanentAddress', e.target.value)}
                      className={inputClasses(!!errors.permanentAddress)}
                      placeholder="Filled from the back of your Aadhaar, or type it with the PIN code"
                    />
                    {errors.permanentAddress && <p className="text-red-500 text-xs mt-1">{errors.permanentAddress}</p>}
                  </div>
                  <div>
                    <label htmlFor="permanentAddressProof" className="block text-sm font-medium text-gray-700">Permanent Address Proof *</label>
                    <select
                      id="permanentAddressProof"
                      value={riderInfo.permanentAddressProof || 'Aadhaar Card'}
                      onChange={e => handleRiderInfoChange('permanentAddressProof', e.target.value)}
                      className={inputClasses(false)}
                    >
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Voter ID">Voter ID</option>
                      <option value="Passport">Passport</option>
                      <option value="Utility Bill">Utility Bill</option>
                    </select>
                  </div>
                </div>

                {useAadhaarAsLocal ? (
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200" role="status">
                    <div className="text-sm text-emerald-900">
                      <p className="font-semibold">✓ Your Aadhaar shows a Bangalore address</p>
                      <p className="text-emerald-800 mt-0.5">It will be used as your local address. No separate local address proof is needed.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLocalAddressDiffers(true)}
                      className="text-sm font-semibold text-primary underline underline-offset-2 hover:text-primary-dark"
                    >
                      My current address is different
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {aadhaarLocality === 'outside' && !localAddressDiffers && (
                      <p className="text-sm p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900" role="status">
                        Your Aadhaar address is outside Bangalore. Enter your current Bangalore address and upload a document that shows it (rent agreement, electricity bill, etc.).
                      </p>
                    )}
                    {aadhaarLocality === 'unknown' && (
                      <p className="text-xs text-gray-500">
                        If the back of your Aadhaar shows a Bangalore address, you won't need a separate local address proof.
                      </p>
                    )}
                    {localAddressDiffers && aadhaarLocality === 'bangalore' && (
                      <button
                        type="button"
                        onClick={() => setLocalAddressDiffers(false)}
                        className="text-sm font-semibold text-primary underline underline-offset-2"
                      >
                        Use my Aadhaar address instead
                      </button>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="localAddress" className="block text-sm font-medium text-gray-700">Local Bangalore Address *</label>
                        <textarea
                          id="localAddress"
                          rows={3}
                          value={riderInfo.localAddress || ''}
                          onChange={e => handleRiderInfoChange('localAddress', e.target.value)}
                          className={inputClasses(!!errors.localAddress)}
                          placeholder="House no., street, area, Bengaluru - 560xxx"
                        />
                        {errors.localAddress && <p className="text-red-500 text-xs mt-1">{errors.localAddress}</p>}
                      </div>
                      <div>
                        <label htmlFor="localAddressProof" className="block text-sm font-medium text-gray-700">Local Address Proof *</label>
                        <select
                          id="localAddressProof"
                          value={riderInfo.localAddressProof || ''}
                          onChange={e => handleRiderInfoChange('localAddressProof', e.target.value)}
                          className={inputClasses(!!errors.localAddressProof)}
                        >
                          <option value="">Select proof type</option>
                          <option value="Rent Agreement">Rent Agreement</option>
                          <option value="Electricity Bill">Electricity Bill</option>
                          <option value="Water Bill">Water Bill</option>
                          <option value="Gas Bill">Gas Bill</option>
                          <option value="Voter ID">Voter ID</option>
                          <option value="Passport">Passport</option>
                          <option value="Driving License">Driving License</option>
                        </select>
                        {errors.localAddressProof && <p className="text-red-500 text-xs mt-1">{errors.localAddressProof}</p>}
                        {riderInfo.localAddressProof && (
                          <div className="mt-3">
                            <DocumentUpload
                              label={`Upload ${riderInfo.localAddressProof}`}
                              hint="Page showing your Bangalore address"
                              required
                              idPrefix="local-proof"
                              file={localProofFile}
                              ocr={ocrState.LocalProof}
                              error={errors.localAddressProofDocument}
                              onFile={f => handleDocumentFile('LocalProof', f)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  id="deliveryExecutive"
                  checked={riderInfo.deliveryExecutive || false}
                  onChange={e => handleRiderInfoChange('deliveryExecutive', e.target.checked)}
                  className="h-4 w-4 text-primary border-gray-300 rounded focus:ring-primary"
                />
                <label htmlFor="deliveryExecutive" className="text-sm font-medium text-gray-700">I am a Delivery Executive</label>
              </div>

              {riderInfo.deliveryExecutive && (
                <div>
                  <label htmlFor="deliveryId" className="block text-sm font-medium text-gray-700">Delivery ID</label>
                  <input
                    type="text"
                    id="deliveryId"
                    value={riderInfo.deliveryId || ''}
                    onChange={e => handleRiderInfoChange('deliveryId', e.target.value)}
                    className={inputClasses(false)}
                  />
                </div>
              )}


              {/* Rental Period Section */}
              <div className="space-y-4 mb-8">
                <div className="flex items-center gap-2 border-b-2 border-secondary pb-2 mb-4">
                  <svg className="w-6 h-6 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <h3 className="text-lg font-bold text-gray-900">Rental Period</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="rentalPeriodCommencementDate" className="block text-sm font-medium text-gray-700">Commencement Date</label>
                    <input
                      type="date"
                      id="rentalPeriodCommencementDate"
                      value={riderInfo.rentalPeriodCommencementDate || ''}
                      onChange={e => handleRiderInfoChange('rentalPeriodCommencementDate', e.target.value)}
                      className={inputClasses(false)}
                    />
                  </div>
                  <div>
                    <label htmlFor="startedDate" className="block text-sm font-medium text-gray-700">Started Date</label>
                    <input
                      type="date"
                      id="startedDate"
                      value={riderInfo.startedDate || ''}
                      onChange={e => handleRiderInfoChange('startedDate', e.target.value)}
                      className={inputClasses(false)}
                    />
                  </div>
                  <div>
                    <label htmlFor="returnDate" className="block text-sm font-medium text-gray-700">Return Date</label>
                    <input
                      type="date"
                      id="returnDate"
                      value={riderInfo.returnDate || ''}
                      onChange={e => handleRiderInfoChange('returnDate', e.target.value)}
                      className={inputClasses(false)}
                    />
                  </div>
                </div>
              </div>

              {/* Vehicle Details Section */}
              <div className="space-y-4 mb-8">
                <div className="flex items-center gap-2 border-b-2 border-green-600 pb-2 mb-4">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <h3 className="text-lg font-bold text-gray-900">Vehicle Details</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="vehicleName" className="block text-sm font-medium text-gray-700">Vehicle Name</label>
                    <input
                      id="vehicleName"
                      type="text"
                      value={bike.name}
                      readOnly
                      className="mt-1 block w-full p-3 bg-gray-50 border border-input rounded-lg text-gray-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicleType" className="block text-sm font-medium text-gray-700">Type</label>
                    <input
                      id="vehicleType"
                      type="text"
                      value={bike.type}
                      readOnly
                      className="mt-1 block w-full p-3 bg-gray-50 border border-input rounded-lg text-gray-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="vehicleCategory" className="block text-sm font-medium text-gray-700">Category</label>
                    <input
                      type="text"
                      id="vehicleCategory"
                      value={getVehicleCategory(bike)}
                      readOnly
                      className="mt-1 block w-full p-3 bg-gray-50 border border-input rounded-lg text-gray-800"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicleColor" className="block text-sm font-medium text-gray-700">Color</label>
                    <input
                      type="text"
                      id="vehicleColor"
                      value={getVehicleColor(bike) || 'Confirmed at pickup'}
                      readOnly
                      className="mt-1 block w-full p-3 bg-gray-50 border border-input rounded-lg text-gray-800"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="vehicleModelId" className="block text-sm font-medium text-gray-700">Vehicle Model ID</label>
                  <input
                    type="text"
                    id="vehicleModelId"
                    value={String(bike.id)}
                    readOnly
                    className="mt-1 block w-full p-3 bg-gray-50 border border-input rounded-lg text-gray-800"
                  />
                  <p className="text-xs text-gray-500 mt-1">The registration number of your specific vehicle will be confirmed at pickup.</p>
                </div>
              </div>

              {/* Driving License Upload - Only for non-electric vehicles */}
              {bike.type !== 'Electric' && (
                <div className="mb-6">
                  <label htmlFor="document" className="block text-sm font-medium text-gray-700">Upload Driving Licence (PDF/JPG) *</label>
                  <div className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 ${errors.document ? 'border-red-500' : 'border-gray-300'} border-dashed rounded-md`}>
                    <div className="space-y-1 text-center">
                      <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <div className="flex text-sm text-gray-600">
                        <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-primary hover:text-secondary focus-within:outline-none">
                          <span>{drivingLicenceFile ? drivingLicenceFile.name : 'Upload a file'}</span>
                          <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={e => setDrivingLicenceFile(e.target.files ? e.target.files[0] : null)} />
                        </label>
                        <p className="pl-1">{!drivingLicenceFile && 'or drag and drop'}</p>
                      </div>
                      <p className="text-xs text-gray-500">PNG, JPG, PDF up to 10MB</p>
                    </div>
                  </div>
                  {errors.document && <p className="text-red-500 text-xs mt-1">{errors.document}</p>}
                </div>
              )}

              {/* Info banner for electric vehicles */}
              {bike.type === 'Electric' && (
                <div className="mb-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-500 rounded-lg shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-green-900 mb-1 flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        No Driving License Required
                      </h4>
                      <p className="text-xs text-green-800 leading-relaxed">
                        Electric scooters with low-power motors do not require a driving license. Your identity cards (Aadhaar & PAN) are sufficient for booking. Book a vehicle and enjoy the ride with no fuel. Save money and ride green
                      </p>
                    </div>
                  </div>
                </div>
              )}
              {/* Document Submission Acknowledgment */}
              <div className="flex items-start mb-6">
                <div className="flex items-center h-5">
                  <input id="documents" name="documents" type="checkbox" checked={documentsAcknowledged} onChange={e => setDocumentsAcknowledged(e.target.checked)} className={`focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded ${errors.documents ? 'border-red-500' : ''}`} />
                </div>
                <div className="ml-3 text-sm">
                  <label htmlFor="documents" className="font-medium text-gray-700">
                    I acknowledge that I must submit <strong>original PAN and Aadhaar cards</strong> before vehicle pickup
                  </label>
                  {errors.documents && <p className="text-red-500 text-xs">{errors.documents}</p>}
                </div>
              </div>

              <div className="flex items-start mb-6">
                <div className="flex items-center h-5">
                  <input id="terms" name="terms" type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} className={`focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded ${errors.terms ? 'border-red-500' : ''}`} />
                </div>
                <div className="ml-3 text-sm">
                  <label htmlFor="terms" className="font-medium text-gray-700">I agree to the <a href="#" onClick={(e) => { e.preventDefault(); setIsTermsModalOpen(true); }} className="text-primary hover:underline cursor-pointer">Terms and Conditions</a></label>
                  {errors.terms && <p className="text-red-500 text-xs">{errors.terms}</p>}
                </div>
              </div>

              {Object.keys(errors).length > 0 && (
                <div data-error-banner="true" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <p className="font-bold mb-1">Please complete the highlighted fields before continuing:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {Object.values(errors).slice(0, 4).map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-8 flex justify-between items-center">
                <button onClick={() => setStep(0)} className="text-primary font-semibold hover:underline">&larr; Back to Summary</button>
                <button onClick={validateStep2} className="bg-secondary text-white font-bold py-3 px-8 rounded-xl hover:bg-opacity-90 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 shadow-md hover:shadow-lg flex items-center gap-2">
                  Proceed to Payment <ArrowRightIcon className="w-5 h-5" />
                </button>
              </div>
            </div >
          )}

          {
            step === 2 && (
              <div className="bg-white rounded-3xl border border-[#EAEFF4] shadow-[0_10px_35px_-5px_rgba(0,0,0,0.05)] p-5 sm:p-8 mb-28 sm:mb-0">
                {/* Header */}
                <div className="flex items-center gap-3 mb-5 sm:mb-6 pb-4 border-b border-[#EAEFF4]">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm flex-shrink-0">3</div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#2A3547] leading-tight">Complete Payment</h2>
                    <p className="text-xs sm:text-sm text-[#7C8FAC]">Choose how you would like to pay</p>
                  </div>
                </div>

                <div className="max-w-xl mx-auto">
                  {/* Compact order summary */}
                  <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-2xl bg-[#F8FAFC] border border-[#EAEFF4] mb-5">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-[#EAEFF4] flex items-center justify-center flex-shrink-0 overflow-hidden">
                      <img src={bike.images[0]} alt={bike.name} className="w-full h-full object-contain p-1" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-[#2A3547] text-sm sm:text-base truncate">{bike.name}</p>
                      <p className="text-[11px] sm:text-xs text-[#7C8FAC] mt-0.5 leading-snug">
                        {formatDate(searchParams.pickupDate, searchParams.pickupTime)}
                        <span className="mx-1">&rarr;</span>
                        {formatDate(searchParams.dropDate, searchParams.dropTime)}
                      </p>
                      {appliedCoupon && (
                        <p className="text-[11px] font-semibold text-green-700 mt-1">Coupon {appliedCoupon.code} applied &middot; &minus;₹{discount.toFixed(2)}</p>
                      )}
                    </div>
                  </div>

                  {/* Payment method selector */}
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C8FAC] mb-2">Payment method</p>
                  <div role="radiogroup" aria-label="Payment method" className="space-y-3">
                    {([
                      {
                        id: 'ONLINE' as const,
                        title: 'Pay Online',
                        subtitle: 'UPI, cards, net banking & wallets',
                        badge: 'Instant confirmation',
                        icon: <CreditCardIcon className="w-5 h-5" />,
                      },
                      {
                        id: 'CASH' as const,
                        title: 'Pay at Pickup',
                        subtitle: 'Pay in cash when you collect the bike',
                        badge: null,
                        icon: (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                        ),
                      },
                    ]).map(opt => {
                      const selected = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={isProcessing}
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`w-full min-h-[72px] flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition-colors duration-200 touch-manipulation select-none disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${selected ? 'border-primary bg-primary/[0.04]' : 'border-[#EAEFF4] bg-white active:bg-gray-50'}`}
                        >
                          <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${selected ? 'bg-primary text-white' : 'bg-[#F4F7FB] text-[#5A6A85]'}`}>
                            {opt.icon}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-bold text-[15px] text-[#2A3547]">{opt.title}</span>
                              {opt.badge && (
                                <span className="text-[10px] font-bold uppercase tracking-wide text-green-700 bg-green-100 px-2 py-0.5 rounded-full">{opt.badge}</span>
                              )}
                            </span>
                            <span className="block text-xs text-[#7C8FAC] mt-0.5">{opt.subtitle}</span>
                          </span>
                          <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${selected ? 'border-primary' : 'border-gray-300'}`}>
                            {selected && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Price breakdown */}
                  <div className="mt-5 p-4 rounded-2xl border border-[#EAEFF4] text-sm space-y-2">
                    <div className="flex justify-between text-[#5A6A85]"><span>Rental fare</span><span>₹{baseTotal.toFixed(2)}</span></div>
                    {discount > 0 && <div className="flex justify-between text-green-700"><span>Discount</span><span>&minus;₹{discount.toFixed(2)}</span></div>}
                    <div className="flex justify-between text-[#5A6A85]"><span>Platform fee (2%)</span><span>₹{platformFee.toFixed(2)}</span></div>
                    <div className="flex justify-between items-baseline pt-2 border-t border-[#EAEFF4]">
                      <span className="font-bold text-[#2A3547]">{paymentMethod === 'ONLINE' ? 'Total to pay now' : 'Total due at pickup'}</span>
                      <span className="font-extrabold text-lg text-[#2A3547]">₹{totalPayable.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-[#7C8FAC]">Refundable deposit of ₹{getDeposit(bike)} is collected at pickup.</p>
                  </div>

                  {/* Desktop / tablet CTA */}
                  <button
                    type="button"
                    onClick={paymentMethod === 'ONLINE' ? handleOnlinePayment : handleCashBooking}
                    disabled={isProcessing}
                    className="hidden sm:flex w-full mt-5 items-center justify-center gap-2 bg-primary text-white font-bold py-4 rounded-2xl shadow-md hover:shadow-lg hover:bg-opacity-95 active:scale-[0.99] transition-all disabled:opacity-70 disabled:cursor-wait"
                  >
                    {isProcessing ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Processing&hellip;
                      </>
                    ) : paymentMethod === 'ONLINE' ? (
                      <>Pay ₹{totalPayable.toFixed(2)} securely <ArrowRightIcon className="w-5 h-5" /></>
                    ) : (
                      <>Confirm booking <ArrowRightIcon className="w-5 h-5" /></>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-1.5 mt-4 text-[11px] text-[#7C8FAC]">
                    <ShieldCheckIcon className="w-4 h-4 text-green-600" />
                    <span>Online payments secured by Razorpay</span>
                  </div>

                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      disabled={isProcessing}
                      className="inline-flex items-center gap-1 text-primary font-semibold text-sm py-2 px-3 rounded-lg hover:bg-primary/5 disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                      Back to Details
                    </button>
                  </div>
                </div>

                {/* Mobile sticky pay bar (Android / iOS) */}
                <div
                  className="sm:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EAEFF4] shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.12)] px-4 pt-3"
                  style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7C8FAC]">{paymentMethod === 'ONLINE' ? 'Pay now' : 'Due at pickup'}</p>
                      <p className="text-lg font-extrabold text-[#2A3547] leading-tight">₹{totalPayable.toFixed(2)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={paymentMethod === 'ONLINE' ? handleOnlinePayment : handleCashBooking}
                      disabled={isProcessing}
                      className="flex-1 min-h-[52px] flex items-center justify-center gap-2 bg-primary text-white font-bold text-[15px] rounded-2xl shadow-md active:scale-[0.98] transition-transform touch-manipulation disabled:opacity-70"
                    >
                      {isProcessing ? (
                        <>
                          <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          Processing&hellip;
                        </>
                      ) : paymentMethod === 'ONLINE' ? (
                        <>Pay securely <ArrowRightIcon className="w-5 h-5" /></>
                      ) : (
                        <>Confirm booking <ArrowRightIcon className="w-5 h-5" /></>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )
          }
        </div >
      </div >

      {/* Terms and Conditions Modal */}
      {
        isTermsModalOpen && (
          <div className="fixed inset-0 bg-black/60 z-[80] flex items-center justify-center p-4" onClick={() => setIsTermsModalOpen(false)}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              {/* Modal Header */}
              <div className="p-6 border-b flex justify-between items-center">
                <h2 className="text-2xl font-heading font-extrabold uppercase tracking-widest text-primary">Terms & Conditions</h2>
                <button onClick={() => setIsTermsModalOpen(false)} className="text-gray-500 hover:text-gray-700" aria-label="Close terms modal">
                  <XIcon className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Content - Scrollable */}
              <div className="flex-1 overflow-y-auto p-6 text-sm text-gray-700 leading-relaxed">
                <p className="text-sm text-gray-600 mb-6">Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">1. Defined Terms:</h3>
                  <p className="mb-2"><strong>1.1. "SEBCHRIS MOBILITY PVT LTD"</strong> (hereinafter referred as the Company). The registered address of the Company is 13 & 14, Horamavu Agara Village, Kalyan Nagar, Babusapalya, Bengaluru -560043.</p>
                  <p className="mb-2"><strong>1.2. "User"</strong> shall mean an individual or entity that has accepted the terms and conditions for leasing or renting a Vehicle from the Company.</p>
                  <p className="mb-2"><strong>1.3. "Agreement"</strong> means the Service Agreement between the Company and the User.</p>
                  <p className="mb-2"><strong>1.4. "Vehicle"</strong> shall mean any motorcycle, motorbike, or scooter provided by the Company to a User for leasing or renting.</p>
                  <p className="mb-2"><strong>1.5. "Conditions"</strong> means the General Conditions of Use governing the hiring, leasing, or renting of Vehicles.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">2. Eligibility & Documentation:</h3>
                  <p className="mb-2"><strong>2.1. Age:</strong> The User must be 18 years old or older to hire a Vehicle.</p>
                  <p className="mb-2"><strong>2.2. Valid Driving Licence:</strong> The User must possess a valid driving licence issued by the relevant authorities in India.</p>
                  <p className="mb-2"><strong>2.3. Submission of Original Documents:</strong> The User shall submit original documents, including but not limited to, a driving licence, identity proof, and address proof.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">3. Vehicle Use and Maintenance:</h3>
                  <p className="mb-2"><strong>3.1. Authorised Vehicle Use:</strong> The User is authorized to use only the Vehicle booked in their name.</p>
                  <p className="mb-2"><strong>3.2. Vehicle Condition Check:</strong> The User confirms having thoroughly inspected the vehicle before rental.</p>
                  <p className="mb-2"><strong>3.3. Safety and Responsibility:</strong> The Company shall not be responsible for the safety of the User. The User is required to wear a helmet and other safety gear as mandated by law.</p>
                  <p className="mb-2"><strong>3.4. Maintenance:</strong> The User agrees to maintain the scooter in good condition and return it in the same condition, subject to reasonable wear and tear.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">4. Rental Period, Fees, and Charges:</h3>
                  <p className="mb-2"><strong>4.1. Rental Fees:</strong> The User agrees to pay the rental fees as specified by the company.</p>
                  <p className="mb-2"><strong>4.2. Late Return:</strong> Failure to return the Scooter by the scheduled return time will result in additional fees.</p>
                  <p className="mb-2"><strong>4.3. Security Deposit:</strong> A Security Deposit is required at the time of Vehicle rental. 50% will be refunded if conditions are met.</p>
                  <p className="mb-2"><strong>4.4. Non-Refundable Payments:</strong> All payments made by the User, except for the Security Deposit, are non-refundable.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">5. Prohibited Uses:</h3>
                  <p className="mb-2">The User shall NOT:</p>
                  <ul className="list-disc pl-6 space-y-1">
                    <li>Use the scooter for racing or reckless driving</li>
                    <li>Drive the scooter off-road</li>
                    <li>Operate the scooter under the influence of alcohol, drugs, or medicine</li>
                    <li>Engage in any criminal or illegal activities</li>
                    <li>Use a mobile phone while operating the scooter</li>
                  </ul>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">6. Liability:</h3>
                  <p className="mb-2"><strong>6.1. User Responsibility:</strong> The Company is not liable for any injuries, damages, losses, or death arising from the User's use of the Vehicle.</p>
                  <p className="mb-2"><strong>6.2. Reporting Incidents:</strong> In the event of theft, accident, or other incidents, the User must immediately report to the Company and the nearest police station.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">7. Termination:</h3>
                  <p>The Company reserves the right to terminate this Agreement immediately if the User breaches any terms or conditions outlined herein.</p>
                </section>

                <section className="mb-6">
                  <h3 className="text-lg font-bold text-primary mb-3">8. Miscellaneous:</h3>
                  <p className="mb-2">This Agreement shall be governed by and construed in accordance with the laws of India. Any disputes arising out of this Agreement shall be subject to the exclusive jurisdiction of the courts of Bangalore.</p>
                  <p>By renting a vehicle from the Company, the User acknowledges that they have read, understood, and agreed to be bound by these Terms and Conditions.</p>
                </section>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t bg-gray-50 rounded-b-xl">
                <button onClick={() => setIsTermsModalOpen(false)} className="w-full bg-primary text-white font-bold py-3 rounded-lg hover:bg-opacity-90 transition">
                  Close
                </button>
              </div>
            </div>
          </div>
        )
      }
      {isScannerOpen && (
        <React.Suspense fallback={<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 text-white">Loading scanner…</div>}>
          <DocumentScanner
            onDataExtracted={handleScannerData}
            onClose={() => setIsScannerOpen(false)}
          />
        </React.Suspense>
      )}
    </>
  );
};

export default BookingPage;
