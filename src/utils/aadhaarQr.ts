/**
 * Aadhaar QR code reader — runs fully in the browser.
 *
 * Every Aadhaar card / e-Aadhaar carries a QR code issued by UIDAI. It holds the exact
 * name, date of birth, gender and address, so reading it is far more reliable than OCR.
 *
 * Supported formats (implemented from UIDAI's public Secure QR specification):
 *  - Secure QR (V1/V2/V3, cards issued since 2019): a long decimal number →
 *    big-endian bytes → GZIP → fields separated by byte 255. Contains only the LAST 4 digits of the Aadhaar number.
 *  - Old XML QR (pre-2019 cards): <PrintLetterBarcodeData uid=".." name=".." .../> — contains the full number.
 *
 * QR detection: browser BarcodeDetector (when available) → zxing-wasm (MIT) → jsQR (Apache-2.0) as a last resort.
 * Note: this reads the data; it does not verify UIDAI's digital signature.
 */
import jsQR from 'jsqr';
import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader';

export interface AadhaarQrData {
  format: 'secure' | 'xml';
  version?: string;
  name?: string;
  dob?: string;        // DD/MM/YYYY or YYYY
  gender?: string;     // Male / Female / Transgender
  address?: string;
  uid?: string;        // full number (old XML QR only)
  uidLast4?: string;   // Secure QR: last 4 digits of the Aadhaar number
}

// ---------------------------------------------------------------------------
// QR detection
// ---------------------------------------------------------------------------

const toCanvas = (source: CanvasImageSource, width: number, height: number, maxSide: number, allowUpscale = false): HTMLCanvasElement => {
  const fit = maxSide / Math.max(width, height);
  const scale = allowUpscale ? Math.min(fit, 2.5) : Math.min(1, fit);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width * scale));
  c.height = Math.max(1, Math.round(height * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
};

// zxing-wasm (MIT): the C++ ZXing reader compiled to WebAssembly. Much better than jsQR on the dense
// Aadhaar Secure QR, especially in screenshots/low-res photos. The .wasm is self-hosted from /public/zxing.
let zxingReady = false;
const ensureZxing = () => {
  if (!zxingReady) {
    prepareZXingModule({
      overrides: {
        locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `/zxing/${path}` : prefix + path),
      },
    });
    zxingReady = true;
  }
};

const readWithZxing = async (source: CanvasImageSource, width: number, height: number): Promise<string | null> => {
  ensureZxing();
  // Small screenshots: enlarge a little so each QR square spans more pixels
  const sizes = Math.max(width, height) < 1400 ? [2000, 0] : [0, 2400];
  for (const maxSide of sizes) {
    const c = maxSide === 0 ? toCanvas(source, width, height, 4000) : toCanvas(source, width, height, maxSide, true);
    const img = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    const results = await readBarcodes(img, { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4 });
    const longest = results.filter(r => r.isValid && r.text).map(r => r.text).sort((a, b) => b.length - a.length)[0];
    if (longest) return longest;
  }
  return null;
};

/** Find and read a QR code in an image: native detector → zxing → jsQR. */
export const readQrText = async (source: CanvasImageSource, width: number, height: number): Promise<string | null> => {
  // Native detector (Chrome on Android/macOS/ChromeOS) — fast and good with dense codes
  const BD = (globalThis as any).BarcodeDetector;
  if (BD) {
    try {
      const detector = new BD({ formats: ['qr_code'] });
      const codes = await detector.detect(toCanvas(source, width, height, 2400));
      const longest = codes.map((c: any) => c.rawValue as string).sort((a: string, b: string) => b.length - a.length)[0];
      if (longest) return longest;
    } catch { /* fall back */ }
  }

  try {
    const text = await readWithZxing(source, width, height);
    if (text) return text;
  } catch (e) {
    console.warn('[Aadhaar QR] zxing unavailable, falling back to jsQR:', e);
  }

  // jsQR (last resort): dense Aadhaar codes decode best at a moderate size
  for (const maxSide of [1600, 2400, 1100, 800]) {
    const c = toCanvas(source, width, height, maxSide);
    const img = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    if (code?.data) return code.data;
    await new Promise(r => setTimeout(r, 0)); // keep the UI responsive between attempts
  }
  return null;
};

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const decimalToBytes = (decimal: string): Uint8Array => {
  let hex = BigInt(decimal).toString(16);
  if (hex.length % 2) hex = '0' + hex;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
};

/** GZIP-decompress, keeping whatever was decoded even if trailing bytes upset the stream. */
const gunzip = async (bytes: Uint8Array): Promise<Uint8Array> => {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
  } catch (e) {
    if (chunks.length === 0) throw e;
  }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
};

const GENDER: Record<string, string> = { M: 'Male', F: 'Female', T: 'Transgender' };
const tidy = (s?: string) => (s || '').replace(/\s+/g, ' ').trim();
const toSlashDate = (s?: string) => {
  const v = tidy(s);
  const m = v.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/) || v.match(/^(\d{4})[-\/](\d{2})[-\/](\d{2})$/);
  if (!m) return v || undefined;
  return m[1].length === 4 ? `${m[3]}/${m[2]}/${m[1]}` : `${m[1]}/${m[2]}/${m[3]}`;
};

/** Join address parts in the usual Aadhaar order, skipping blanks and repeats. */
const buildAddress = (p: { co?: string; house?: string; street?: string; landmark?: string; locality?: string; vtc?: string; postOffice?: string; subDistrict?: string; district?: string; state?: string; pincode?: string }) => {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const raw of [p.co, p.house, p.street, p.landmark, p.locality, p.vtc, p.postOffice, p.subDistrict, p.district, p.state]) {
    const v = tidy(raw);
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    parts.push(v);
  }
  const pin = tidy(p.pincode);
  const addr = parts.join(', ') + (pin ? ` - ${pin}` : '');
  return addr.length >= 8 ? addr : undefined;
};

const parseSecureQr = async (decimal: string): Promise<AadhaarQrData | null> => {
  const data = await gunzip(decimalToBytes(decimal));

  // Split on byte 255; only the leading text fields are needed (photo + signature follow)
  const fields: string[] = [];
  const latin1 = new TextDecoder('iso-8859-1');
  let start = 0;
  for (let i = 0; i < data.length && fields.length < 20; i++) {
    if (data[i] === 255) { fields.push(latin1.decode(data.subarray(start, i))); start = i + 1; }
  }
  if (fields.length < 16) return null;

  // V2/V3 start with a version tag ("V2"); V1 starts directly with the email/mobile indicator
  const versioned = /^V\d+$/.test(fields[0]);
  const o = versioned ? 1 : 0;
  const f = (k: number) => tidy(fields[o + k]);

  const reference = f(1);
  const result: AadhaarQrData = {
    format: 'secure',
    version: versioned ? fields[0] : 'V1',
    name: f(2) || undefined,
    dob: toSlashDate(f(3)),
    gender: GENDER[f(4).toUpperCase()] || f(4) || undefined,
    address: buildAddress({
      co: f(5), district: f(6), landmark: f(7), house: f(8), locality: f(9), pincode: f(10),
      postOffice: f(11), state: f(12), street: f(13), subDistrict: f(14), vtc: f(15),
    }),
    uidLast4: /^\d{4}/.test(reference) ? reference.slice(0, 4) : undefined,
  };
  return result.name ? result : null;
};

const parseXmlQr = (xml: string): AadhaarQrData | null => {
  const attr = (k: string) => {
    const m = xml.match(new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`, 'i')) || xml.match(new RegExp(`\\b${k}\\s*=\\s*'([^']*)'`, 'i'));
    return m ? tidy(m[1]) : '';
  };
  const name = attr('name');
  if (!name) return null;
  const uid = attr('uid').replace(/\D/g, '');
  return {
    format: 'xml',
    name,
    dob: toSlashDate(attr('dob')) || attr('yob') || undefined,
    gender: GENDER[attr('gender').toUpperCase()] || attr('gender') || undefined,
    address: buildAddress({
      co: attr('co'), house: attr('house'), street: attr('street'), landmark: attr('lm'),
      locality: attr('loc'), vtc: attr('vtc'), postOffice: attr('po'), subDistrict: attr('subdist'),
      district: attr('dist'), state: attr('state'), pincode: attr('pc'),
    }),
    uid: uid.length === 12 ? uid : undefined,
    uidLast4: uid.length === 12 ? uid.slice(8) : undefined,
  };
};

/** Parse the text of an Aadhaar QR code (either format). Returns null if it isn't one. */
export const parseAadhaarQr = async (text: string): Promise<AadhaarQrData | null> => {
  const t = text.trim();
  try {
    if (/PrintLetterBarcodeData|<\?xml|\buid\s*=/.test(t)) return parseXmlQr(t);
    if (/^\d{200,}$/.test(t)) return await parseSecureQr(t);
  } catch (e) {
    console.warn('[Aadhaar QR] Could not decode QR payload:', e);
  }
  return null;
};

/** Convenience: find the QR in an image and parse it. */
export const readAadhaarQr = async (source: CanvasImageSource, width: number, height: number): Promise<AadhaarQrData | null> => {
  const text = await readQrText(source, width, height);
  return text ? parseAadhaarQr(text) : null;
};
