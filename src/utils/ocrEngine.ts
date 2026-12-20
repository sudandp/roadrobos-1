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
import {
  bestAddress, columnAddress, confidentLines, extractAadhaar, extractAddressProof, extractPan,
  isValidAadhaar, mergePassWords, type OcrLine,
} from './ocrParse';

// Field parsing lives in ocrParse.ts (pure, unit-tested); re-exported for existing importers.
export * from './ocrParse';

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
type PrepMode = 'maxChannel' | 'contrast' | 'threshold';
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
    let v: number;
    if (mode === 'maxChannel') {
      v = Math.max(d[i], d[i + 1], d[i + 2]);
    } else if (mode === 'threshold') {
      const maxC = Math.max(d[i], d[i + 1], d[i + 2]);
      v = maxC > 155 ? 255 : 0;
    } else {
      v = Math.max(0, Math.min(255, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - 128) * 1.5 + 128));
    }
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
      const out: { text: string; lines: string[]; words: OcrLine[]; confidence: number }[] = [];
      for (let p = 0; p < OCR_PASSES.length; p++) {
        const { mode, psm } = OCR_PASSES[p];
        await worker.setParameters({ tessedit_pageseg_mode: psm as any });
        const base = 30 + p * 35;
        progressListener = onProgress ? (v: number) => onProgress(Math.round(base + ((v - 40) / 50) * 35)) : null;
        const { data } = await worker.recognize(prepareForOcr(source, w, h, mode));
        progressListener = null;
        // Word boxes let the parser keep only the English address column (see columnAddress)
        const words: OcrLine[] = (data.lines || []).map((l: any) => ({
          words: (l.words || []).map((wd: any) => ({ text: wd.text, confidence: wd.confidence, ...wd.bbox })),
        }));
        out.push({ text: data.text || '', lines: confidentLines(data), words, confidence: data.confidence || 0 });
      }

      // If PAN number was missed on both standard passes, try a binarized threshold pass with A-Z0-9 whitelist
      if (type === 'PAN') {
        const hasPan = out.some(p => !!extractPan(p.lines, p.text).idNumber);
        if (!hasPan) {
          try {
            await worker.setParameters({
              tessedit_pageseg_mode: '6' as any,
              tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 \n',
            } as any);
            const { data } = await worker.recognize(prepareForOcr(source, w, h, 'threshold'));
            const words: OcrLine[] = (data.lines || []).map((l: any) => ({
              words: (l.words || []).map((wd: any) => ({ text: wd.text, confidence: wd.confidence, ...wd.bbox })),
            }));
            out.push({ text: data.text || '', lines: confidentLines(data), words, confidence: data.confidence || 0 });
          } finally {
            await worker.setParameters({ tessedit_char_whitelist: '' } as any);
          }
        }
      }
      return out;
    });

    // 4. Extract from each pass; first pass that finds a field wins (Aadhaar numbers must pass the checksum).
    //    Address: both passes' words are merged by position first (each pass misses different words),
    //    then the most complete candidate is kept.
    const extract = (pass: { text: string; lines: string[]; words: OcrLine[] }) =>
      type === 'Aadhaar' ? extractAadhaar(pass.lines, pass.text, pass.words)
        : type === 'PAN' ? extractPan(pass.lines, pass.text)
        : extractAddressProof(pass.lines, pass.text, pass.words);
    const perPass = passes.map(extract);
    const pick = <K extends 'idNumber' | 'userName' | 'dob'>(k: K) => perPass.map(f => f[k]).find(Boolean);
    const mergedAddress = type === 'PAN' ? undefined : columnAddress(mergePassWords(passes.map(p => p.words)));
    const ocrFields = {
      idNumber: pick('idNumber'), userName: pick('userName'), dob: pick('dob'),
      address: type === 'PAN' ? undefined : bestAddress([mergedAddress, ...perPass.map(f => f.address)]),
    };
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
