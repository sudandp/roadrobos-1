/**
 * On-device OCR for Indian ID cards (Aadhaar / PAN) using Tesseract.js (open source, Apache-2.0).
 *
 * - Runs entirely in the browser: no API key, no cost, card images never leave the device.
 * - Engine + English language data are self-hosted from /public/tesseract
 *   (copied from node_modules/tesseract.js, tesseract.js-core and @tesseract.js-data/eng).
 */
import { createWorker, type Worker } from 'tesseract.js';
import * as pdfjsHost from 'pdfjs-dist';
import { readAadhaarQr, type AadhaarQrData } from './aadhaarQr';

/** Aadhaar and PAN have dedicated parsers; 'AddressProof' is any bill/agreement showing an address. */
export type OcrDocType = 'Aadhaar' | 'PAN' | 'AddressProof';

export interface ParsedDocumentData {
  userName?: string;
  idNumber?: string;
  dob?: string;
  address?: string;
  documentType: OcrDocType;
  confidence: number;
  processedImage?: string; // The specific image/page used for OCR
  /** Text lines read from the card (low-confidence words shown as "#") — for the "View data" panel */
  rawLines?: string[];
  /** Original image size, and whether it's too small for reliable reading of small print */
  imageSize?: { width: number; height: number };
  lowResolution?: boolean;
  /** True when the Aadhaar number passed the Verhoeff checksum */
  idChecksumValid?: boolean;
  /** Present when the UIDAI QR code was read — name/DOB/address then come from the QR, not OCR */
  qr?: {
    format: 'secure' | 'xml';
    gender?: string;
    uidLast4?: string;
    numberMatchesQr?: boolean;
  };
}

// ---------------------------------------------------------------------------
// Engine setup
// ---------------------------------------------------------------------------

const initPdfWorker = () => {
  if (!pdfjsHost.GlobalWorkerOptions.workerSrc) {
    pdfjsHost.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  }
};

let progressListener: ((p: number) => void) | null = null;
let workerPromise: Promise<Worker> | null = null;

// One shared worker, created on first use and reused for every card
const getWorker = (): Promise<Worker> => {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1 /* LSTM engine */, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/core',
      langPath: '/tesseract/lang',
      gzip: false, // served uncompressed: some hosts auto-decompress .gz, which would break loading
      workerBlobURL: false,
      logger: (m: { status: string; progress: number }) => {
        if (m.status === 'recognizing text' && progressListener) {
          progressListener(40 + Math.round(m.progress * 50)); // 40% → 90%
        }
      },
    }).catch(err => {
      workerPromise = null; // allow a retry next time
      throw err;
    });
  }
  return workerPromise;
};

// ---------------------------------------------------------------------------
// Image preparation
// ---------------------------------------------------------------------------

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });

export const pdfFirstPageToCanvas = async (file: File): Promise<HTMLCanvasElement> => {
  initPdfWorker();
  const pdf = await pdfjsHost.getDocument({ data: await file.arrayBuffer() }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.5 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await (page as any).render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
  return canvas;
};

/**
 * Upscale and clean the image for Tesseract. Two modes, tuned on real PAN/Aadhaar photos:
 *  - 'maxChannel': each pixel = brightest of R/G/B. Coloured security backgrounds (blue PAN, tinted
 *    Aadhaar) turn near-white while black print stays dark — this is what makes the name/DOB on a PAN readable.
 *  - 'contrast':   greyscale with a contrast stretch — best for numbers in sparse layouts / small images.
 */
type PrepMode = 'maxChannel' | 'contrast';
const prepareForOcr = (source: CanvasImageSource, width: number, height: number, mode: PrepMode): HTMLCanvasElement => {
  const targetWidth = Math.min(Math.max(width, 1800), 2600);
  const scale = targetWidth / width;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = mode === 'maxChannel'
      ? Math.max(d[i], d[i + 1], d[i + 2])
      : Math.max(0, Math.min(255, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - 128) * 1.5 + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
};

// Tesseract page-segmentation modes: 6 = one uniform block of text, 11 = sparse text anywhere
const OCR_PASSES: { mode: PrepMode; psm: string }[] = [
  { mode: 'maxChannel', psm: '6' },
  { mode: 'contrast', psm: '11' },
];

// One card at a time: the passes change worker settings, so parallel uploads must not interleave
let ocrQueue: Promise<unknown> = Promise.resolve();
const runExclusive = <T,>(fn: () => Promise<T>): Promise<T> => {
  const next = ocrQueue.then(fn, fn);
  ocrQueue = next.catch(() => undefined);
  return next;
};

/** Images this small can't hold readable name/address text (≈5px tall) — warn the customer. */
export const LOW_RES_LIMIT = 700;

// ---------------------------------------------------------------------------
// Field extraction
// ---------------------------------------------------------------------------

// Verhoeff checksum — every real Aadhaar number passes it, OCR misreads almost never do.
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
export const isValidAadhaar = (num: string): boolean => {
  if (!/^[2-9]\d{11}$/.test(num)) return false;
  let c = 0;
  num.split('').reverse().forEach((ch, i) => { c = VERHOEFF_D[c][VERHOEFF_P[i % 8][+ch]]; });
  return c === 0;
};

const NOT_A_NAME = /(government|india|income|tax|department|permanent|account|number|card|signature|father|mother|husband|date|birth|dob|year|male|female|gender|address|enrol|aadhaar|aadhar|unique|identification|authority|help|www|issue|download|vid|govt|mera|pehchan)/i;

export const cleanLine = (l: string) => l.replace(/[|_~`'"“”‘’<>{}[\]\\]/g, ' ').replace(/\s+/g, ' ').trim();

const toTitleCase = (s: string) =>
  s.toLowerCase().replace(/\s+/g, ' ').trim().replace(/\b[a-z]/g, c => c.toUpperCase());

/**
 * Pull a person's name out of one OCR line, tolerating noise from real photos
 * (stray symbols, misread Hindi, card edges), e.g. "ee) Deepika S |" → "Deepika S".
 * Names on Aadhaar/PAN are printed in Title Case or CAPS, so every word must start with a capital;
 * this rejects most lowercase OCR junk.
 */
export const nameFromLine = (line: string): string | undefined => {
  if (!line || NOT_A_NAME.test(line)) return undefined;
  const tokens = line.split(/\s+/).map(t => t.replace(/^[^A-Za-z]+|[^A-Za-z.]+$/g, ''));
  // A word is name-like if it starts with a capital and (unless it's a 1-letter initial) contains a vowel —
  // misread gibberish like "Wv", "Shr", "Tf" has none.
  const isNameWord = (t: string) => {
    if (!/^[A-Z][A-Za-z]*\.?$/.test(t)) return false;
    const core = t.replace('.', '');
    return core.length === 1 || (core.length >= 2 && /[aeiouyAEIOUY]/.test(core));
  };

  // Longest run of consecutive name-like words
  let best: string[] = [];
  let run: string[] = [];
  for (const t of tokens) {
    if (t && isNameWord(t)) { run.push(t); if (run.length > best.length) best = [...run]; }
    else run = [];
  }
  const letters = best.join('').replace(/[^A-Za-z]/g, '').length;
  if (best.length === 0 || best.length > 5 || letters < 4 || !best.some(w => w.replace('.', '').length >= 3)) return undefined;

  // The name should be most of the line, not a short fragment inside a junk line
  const lineChars = line.replace(/\s/g, '').length;
  if (letters / lineChars < 0.5) return undefined;
  // A lone word surrounded by discarded low-confidence words ("Hird # Shr") is almost always a misread
  if (best.length === 1 && line.includes('#')) return undefined;

  return toTitleCase(best.join(' ')).replace(/\.$/, '');
};

/**
 * Rebuild text lines keeping only words Tesseract is confident about.
 * Hindi/regional text on the card gets misread as Latin gibberish ("Wv Hird Shr") but with very low
 * confidence (typically 0–40%), while real English print scores 85%+. Low-confidence words are replaced
 * by "#" so they can never be mistaken for (part of) a name. ID numbers are still taken from the full text.
 */
export const MIN_WORD_CONFIDENCE = 65;
export const confidentLines = (data: { text?: string; lines?: Array<{ words?: Array<{ text: string; confidence: number }> }> }): string[] => {
  if (!data.lines || data.lines.length === 0) {
    return (data.text || '').split('\n').map(cleanLine).filter(Boolean);
  }
  return data.lines
    .map(line => cleanLine((line.words || []).map(w => (w.confidence >= MIN_WORD_CONFIDENCE ? w.text : '#')).join(' ')))
    .filter(l => l.replace(/[#\s]/g, '').length > 0);
};

/** Search lines[from..to] (either direction) for the first line containing a name. */
const findNameNear = (lines: string[], from: number, to: number): string | undefined => {
  const step = from <= to ? 1 : -1;
  for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
    if (i < 0 || i >= lines.length) continue;
    const n = nameFromLine(lines[i]);
    if (n) return n;
  }
  return undefined;
};

const isRealDate = (d: number, m: number, y: number) =>
  d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= new Date().getFullYear();

/**
 * Date of birth. Handles clean dates ("16/10/1995") and the common OCR damage where the slashes are
 * dropped or misread as 1/7 ("161071995", "16101995") — but only right after a DOB/Birth label.
 */
export const findDob = (text: string): string | undefined => {
  for (const m of text.matchAll(/(\d{2})\s*[\/\-.]\s*(\d{2})\s*[\/\-.]\s*(\d{4})/g)) {
    if (isRealDate(+m[1], +m[2], +m[3])) return `${m[1]}/${m[2]}/${m[3]}`;
  }
  const labelled = text.match(/(?:dob|d0b|date of birth|birth)[^\d\n]{0,12}([\d\/\-.|lI ]{8,14})/i);
  if (labelled) {
    const raw = labelled[1].replace(/\s/g, '');
    const digits = raw.replace(/[^\d]/g, '');
    const tries: [string, string, string][] = [];
    if (digits.length === 8) tries.push([digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]);
    if (raw.length === 10) tries.push([raw.slice(0, 2), raw.slice(3, 5), raw.slice(6)]);
    if (digits.length === 9) {
      tries.push([digits.slice(0, 2), digits.slice(2, 4), digits.slice(5)]); // dd mm ? yyyy
      tries.push([digits.slice(0, 2), digits.slice(3, 5), digits.slice(5)]); // dd ? mm yyyy
    }
    if (digits.length === 10) tries.push([digits.slice(0, 2), digits.slice(3, 5), digits.slice(6)]);
    for (const [d, m, y] of tries) {
      if (/^\d+$/.test(d + m + y) && isRealDate(+d, +m, +y)) return `${d}/${m}/${y}`;
    }
  }
  const yob = text.match(/(?:year of birth|yob)\D{0,6}((?:19|20)\d{2})/i);
  return yob ? yob[1] : undefined;
};

export const extractAadhaar = (lines: string[], text: string) => {
  // Aadhaar number: 12 digits, usually printed "1234 5678 9012"; skip 16-digit VIDs
  // Groups may only be separated by spaces on the SAME line — otherwise the end of the VID
  // ("… 2401 9530") and the helpline ("1947") on the next line get glued into a fake number.
  // Lines mentioning VID are skipped. Only checksum-valid numbers are accepted.
  const candidates = new Set<string>();
  for (const line of text.split('\n')) {
    if (/\bVID\b/i.test(line)) continue;
    for (const m of line.matchAll(/(?<!\d[ ]?)(\d{4})[ ]?(\d{4})[ ]?(\d{4})(?![ ]?\d)/g)) {
      candidates.add(m[1] + m[2] + m[3]);
    }
  }
  const idNumber = [...candidates].find(isValidAadhaar);

  // Name: printed just above the DOB line (English name sits below the Hindi one, so search upwards)
  let userName: string | undefined;
  const dobIdx = lines.findIndex(l => /(dob|d0b|date of birth|year of birth|birth|\d{2}\s*[\/\-.]\s*\d{2}\s*[\/\-.]\s*\d{4})/i.test(l));
  if (dobIdx > 0) userName = findNameNear(lines, dobIdx - 1, dobIdx - 4);
  // Fallback anchor: the gender line (MALE / FEMALE) comes right after DOB
  if (!userName) {
    const genderIdx = lines.findIndex(l => /\b(male|female|transgender)\b/i.test(l));
    if (genderIdx > 0) userName = findNameNear(lines, genderIdx - 1, genderIdx - 5);
  }
  // e-Aadhaar letters start with "To" followed by the name
  if (!userName) {
    const toIdx = lines.findIndex(l => /^to\b/i.test(l));
    if (toIdx >= 0) userName = findNameNear(lines, toIdx + 1, toIdx + 2);
  }
  // Last resort: first name-like line after the "Government of India" header
  if (!userName) {
    const govIdx = lines.findIndex(l => /(govt|government|goverment).{0,8}india/i.test(l));
    if (govIdx >= 0) userName = findNameNear(lines, govIdx + 1, govIdx + 4);
  }

  // Address — two layouts (uses confidence-filtered lines so Hindi text doesn't leak in):
  //  1. Card back: an "Address:" heading followed by the address up to the PIN code.
  //  2. e-Aadhaar letter: "To" → name → labelled lines (C/O:, VTC:, PO:, District:, State:, PIN Code:).
  let address: string | undefined;
  const confidentText = lines.join('\n');
  const addr = confidentText.match(/addr[e3]ss\s*[:\-;.]?\s*([\s\S]{10,300}?\b\d{3}\s?\d{3}\b)/i);
  if (addr) address = formatAddress(addr[1].split('\n'));
  if (!address) address = letterAddress(lines);

  return { idNumber, userName, address, dob: findDob(text) };
};

// Labels printed in e-Aadhaar letters / card backs that shouldn't appear in the address text
const ADDRESS_LABEL = /^(?:vtc|p\.?o\.?|post office|sub[\s-]*district|district|dist|state|pin\s*code|pincode|pin|landmark|locality|street|house|address)\s*[:\-.]?\s*/i;
const RELATION = /^(c\/o|s\/o|d\/o|w\/o|h\/o)\s*[:\-.]?\s*/i;

/** Turn raw address lines into "C/O X, 12, Street, Town, District, State - 560001". */
export const formatAddress = (rawLines: string[]): string | undefined => {
  const parts: string[] = [];
  const seen = new Set<string>();
  let pin: string | undefined;
  for (const raw of rawLines) {
    for (let token of raw.replace(/#/g, ' ').split(',')) {
      token = token.replace(/\s+/g, ' ').trim();
      if (!token) continue;
      const pinMatch = token.match(/\b(\d{3})\s?(\d{3})\b/);
      if (/pin|^\d{3}\s?\d{3}$/i.test(token) && pinMatch) { pin = pinMatch[1] + pinMatch[2]; continue; }
      // "Bengaluru 560043" / "Bengaluru - 560 043": split the PIN off the end, keep the town
      const trailingPin = token.match(/^(.*[A-Za-z].*?)[\s\-–]*\b(\d{3})\s?(\d{3})$/);
      if (trailingPin) { pin = trailingPin[2] + trailingPin[3]; token = trailingPin[1].trim(); }
      token = token.replace(RELATION, (_m, rel: string) => `${rel.toUpperCase()} `).replace(ADDRESS_LABEL, '').trim();
      // Drop empty labels ("PO:"), phone numbers and stray symbols
      if (!/[A-Za-z0-9]/.test(token) || /^\+?\d[\d\s-]{8,}$/.test(token)) continue;
      const key = token.toLowerCase();
      if (seen.has(key)) continue; // e.g. VTC and Sub District are often the same town
      seen.add(key);
      parts.push(token);
    }
  }
  const address = parts.join(', ') + (pin ? ` - ${pin}` : '');
  return address.length >= 10 ? address : undefined;
};

// Lines on bills/agreements that are never part of an address
const NOT_ADDRESS = /(bill|amount|due|date|units|\brs\.?\b|₹|inr|consumer|account|a\/c|meter|tariff|invoice|total|reading|period|kwh|gst|phone|mobile|tel\b|e-?mail|www\.|http|customer id|connection|sanction|load|receipt|payment|balance|arrears|rent\b|agreement|landlord|tenant|witness|stamp|signature|page \d|situated|residing|premises|between|hereinafter)/i;

/**
 * Generic address proof (electricity/water/gas bill, rental agreement, bank statement…).
 * Uses an "Address:" heading if present; otherwise finds the PIN code (preferring Karnataka 56xxxx)
 * and takes the address-like lines just above it.
 */
export const extractAddressProof = (lines: string[], text: string) => {
  const confidentText = lines.join('\n');
  const labelled = confidentText.match(/addr[e3]ss\s*[:\-;.]?\s*([\s\S]{10,300}?\b\d{3}\s?\d{3}\b)/i);
  let address = labelled ? formatAddress(labelled[1].split('\n')) : undefined;

  if (!address) {
    const pinLines = lines
      .map((l, i) => ({ i, pin: l.match(/\b(\d{3})\s?(\d{3})\b/)?.slice(1).join('') }))
      .filter(x => x.pin && !NOT_ADDRESS.test(lines[x.i].replace(/pin\s*code/i, '')));
    const best = pinLines.find(x => x.pin!.startsWith('56')) || pinLines[0];
    if (best) {
      const block = [lines[best.i]];
      for (let i = best.i - 1; i >= 0 && block.length < 6; i--) {
        const l = lines[i].replace(/#/g, ' ').trim();
        if (!/[A-Za-z]/.test(l) || NOT_ADDRESS.test(l) || /^(name|customer name|consumer name)\b/i.test(l)) break;
        block.unshift(lines[i]);
      }
      // Drop a leading person-name line (bills print the name right above the address)
      if (block.length > 2 && nameFromLine(block[0]) && !/\d/.test(block[0])) block.shift();
      address = formatAddress(block);
    }
  }
  return { idNumber: undefined, userName: undefined, address, dob: undefined as string | undefined };
};

/** e-Aadhaar letter: lines after "To" + name, up to and including the PIN code line. */
const letterAddress = (lines: string[]): string | undefined => {
  const toIdx = lines.findIndex(l => /^to\b[\s#,:]*$/i.test(l.trim()));
  if (toIdx < 0) return undefined;
  let start = toIdx + 1;
  if (lines[start] && nameFromLine(lines[start])) start++; // skip the name line
  const block: string[] = [];
  for (let i = start; i < lines.length && i < start + 12; i++) {
    if (/second pass/i.test(lines[i])) break;
    block.push(lines[i]);
    if (/pin\s*code|\b\d{3}\s?\d{3}\b\s*,?\s*$/i.test(lines[i]) && /\d{3}\s?\d{3}/.test(lines[i])) break;
  }
  return block.some(l => /\d{3}\s?\d{3}/.test(l)) ? formatAddress(block) : undefined;
};

// OCR often swaps look-alike characters; PAN has a fixed letter/digit pattern so we can repair it.
const toLetter: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B', '6': 'G' };
const toDigit: Record<string, string> = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6', T: '7' };
const repairPan = (raw: string): string =>
  raw.split('').map((ch, i) => (i < 5 || i === 9 ? toLetter[ch] || ch : toDigit[ch] || ch)).join('');

export const extractPan = (lines: string[], text: string) => {
  let idNumber: string | undefined;
  const compact = text.toUpperCase().replace(/[^A-Z0-9\n ]/g, '');
  for (const token of compact.split(/[\s\n]+/)) {
    if (token.length !== 10) continue;
    const fixed = repairPan(token);
    if (/^[A-Z]{5}\d{4}[A-Z]$/.test(fixed)) { idNumber = fixed; break; }
  }

  // New PAN cards: "Name" label, value on the next line. Old cards: first name-like line after "GOVT. OF INDIA".
  let userName: string | undefined;
  const nameIdx = lines.findIndex(l => /\bn[a@]me\b/i.test(l) && !/father|fathers|pita/i.test(l));
  if (nameIdx >= 0) userName = findNameNear(lines, nameIdx + 1, nameIdx + 2);
  if (!userName) {
    const govIdx = lines.findIndex(l => /(govt|government|goverment).{0,8}india/i.test(l));
    if (govIdx >= 0) userName = findNameNear(lines, govIdx + 1, govIdx + 4);
  }

  return { idNumber, userName, dob: findDob(text), address: undefined };
};

// ---------------------------------------------------------------------------
// Aadhaar front + back → one image (stored in the existing Aadhaar document slot)
// ---------------------------------------------------------------------------

const fileToCanvas = async (file: File): Promise<HTMLCanvasElement> => {
  if (file.type === 'application/pdf') return pdfFirstPageToCanvas(file);
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Stack the front and back of the Aadhaar into a single JPEG so both sides are kept with the booking. */
export const combineDocumentSides = async (front: File, back: File, fileName = 'aadhaar-front-back.jpg'): Promise<File> => {
  const [a, b] = await Promise.all([fileToCanvas(front), fileToCanvas(back)]);
  const width = Math.min(1600, Math.max(a.width, b.width));
  const ha = Math.round(a.height * (width / a.width));
  const hb = Math.round(b.height * (width / b.width));
  const gap = 24;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = ha + gap + hb;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(a, 0, 0, width, ha);
  ctx.drawImage(b, 0, ha + gap, width, hb);
  const blob: Blob = await new Promise((resolve, reject) =>
    out.toBlob(bl => (bl ? resolve(bl) : reject(new Error('Could not combine images'))), 'image/jpeg', 0.88));
  return new File([blob], fileName, { type: 'image/jpeg' });
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const performOCR = async (
  file: File,
  type: OcrDocType,
  onProgress?: (progress: number) => void
): Promise<ParsedDocumentData> => {
  onProgress?.(10);
  let previewUrl = '';
  try {
    // 1. Get a canvas of the card (first page for PDFs)
    let source: HTMLCanvasElement | HTMLImageElement;
    if (file.type === 'application/pdf') {
      onProgress?.(20);
      source = await pdfFirstPageToCanvas(file);
      previewUrl = (source as HTMLCanvasElement).toDataURL('image/jpeg', 0.85);
    } else {
      previewUrl = URL.createObjectURL(file);
      source = await loadImage(previewUrl);
    }
    const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    // 2. Aadhaar: read the UIDAI QR code first — exact name/DOB/gender/address, no OCR errors
    let qr: AadhaarQrData | null = null;
    if (type === 'Aadhaar') {
      onProgress?.(15);
      try { qr = await readAadhaarQr(source, w, h); } catch (e) { console.warn('[OCR] QR read failed:', e); }
    }

    onProgress?.(30);

    // 3. Recognise text on-device in two passes (different cleaning + layout modes), then merge.
    //    Pass 1 reads names/DOB on patterned backgrounds; pass 2 catches numbers on small/sparse images.
    const worker = await getWorker();
    const passes = await runExclusive(async () => {
      const out: { text: string; lines: string[]; confidence: number }[] = [];
      for (let p = 0; p < OCR_PASSES.length; p++) {
        const { mode, psm } = OCR_PASSES[p];
        await worker.setParameters({ tessedit_pageseg_mode: psm as any });
        const base = 30 + p * 35;
        progressListener = onProgress ? (v: number) => onProgress(Math.round(base + ((v - 40) / 50) * 35)) : null;
        const { data } = await worker.recognize(prepareForOcr(source, w, h, mode));
        progressListener = null;
        out.push({ text: data.text || '', lines: confidentLines(data), confidence: data.confidence || 0 });
      }
      return out;
    });

    // 4. Extract from each pass; first pass that finds a field wins (Aadhaar numbers must pass the checksum)
    const extract = (pass: { text: string; lines: string[] }) =>
      type === 'Aadhaar' ? extractAadhaar(pass.lines, pass.text)
        : type === 'PAN' ? extractPan(pass.lines, pass.text)
        : extractAddressProof(pass.lines, pass.text);
    const perPass = passes.map(extract);
    const pick = <K extends 'idNumber' | 'userName' | 'dob' | 'address'>(k: K) => perPass.map(f => f[k]).find(Boolean);
    const ocrFields = { idNumber: pick('idNumber'), userName: pick('userName'), dob: pick('dob'), address: pick('address') };
    const text = passes.map(p => p.text).join('\n');
    const lines = passes.length > 1
      ? [...passes[0].lines, '— second pass —', ...passes[1].lines]
      : passes[0].lines;
    const ocrConfidence = Math.max(...passes.map(p => p.confidence));
    onProgress?.(100);

    let idNumber = ocrFields.idNumber;
    if (qr?.uid) idNumber = qr.uid; // old XML QR carries the full number
    // Secure QR only has the last 4 digits: prefer an OCR candidate (same line) that matches them
    if (qr?.uidLast4 && !qr.uid) {
      const candidates = text.split('\n').flatMap(l => [...l.matchAll(/(\d{4})[ ]?(\d{4})[ ]?(\d{4})/g)].map(m => m[1] + m[2] + m[3]));
      const match = candidates.find(c => c.endsWith(qr!.uidLast4!) && isValidAadhaar(c));
      if (match) idNumber = match;
    }

    const fields = {
      idNumber,
      userName: qr?.name || ocrFields.userName,
      dob: qr?.dob || ocrFields.dob,
      address: qr?.address || ocrFields.address,
    };

    const result: ParsedDocumentData = {
      ...fields,
      documentType: type,
      confidence: qr ? 100 : Math.round(ocrConfidence),
      processedImage: previewUrl,
      rawLines: lines,
      imageSize: { width: w, height: h },
      lowResolution: Math.max(w, h) < LOW_RES_LIMIT,
      idChecksumValid: type === 'Aadhaar' && fields.idNumber ? isValidAadhaar(fields.idNumber) : undefined,
      qr: qr ? {
        format: qr.format,
        gender: qr.gender,
        uidLast4: qr.uidLast4,
        numberMatchesQr: qr.uidLast4 && fields.idNumber ? fields.idNumber.endsWith(qr.uidLast4) : undefined,
      } : undefined,
    };

    if (!fields.idNumber && !fields.userName && !fields.address) {
      const err: any = new Error('NO_FIELDS_FOUND');
      err.partial = result; // keep what was read so it can still be inspected
      throw err;
    }

    return result;
  } catch (error: any) {
    progressListener = null;
    const detail = String(error?.message || error);
    if (error?.message === 'NO_FIELDS_FOUND') {
      console.warn('[OCR] No fields found on this card. Text read:', error.partial?.rawLines);
      const e: any = new Error('NO_FIELDS_FOUND');
      e.partial = error.partial;
      throw e;
    }
    console.error('[OCR] Reading failed:', error);
    const e: any = new Error(
      // Engine files failed to load (e.g. missing /public/tesseract or /public/zxing files)
      /fetch|load|wasm|worker|importScripts|NetworkError/i.test(detail) ? 'OCR_UNAVAILABLE' : 'OCR_FAILED'
    );
    e.detail = detail;
    throw e;
  }
};
