/**
 * Pure text parsing for Indian ID documents (Aadhaar, PAN, address proofs).
 * No browser or OCR-engine imports, so it can be unit-tested directly
 * (see ocrParse_test.ts). The Tesseract engine lives in ocrEngine.ts.
 */

/** One OCR word with its confidence (0–100) and pixel box. */
export interface OcrWord { text: string; confidence: number; x0: number; y0: number; x1: number; y1: number }
export interface OcrLine { words: OcrWord[] }

// ---------------------------------------------------------------------------
// Aadhaar number checksum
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

// ---------------------------------------------------------------------------
// Names and lines
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Date of birth
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

// Labels printed in e-Aadhaar letters / card backs that shouldn't appear in the address text
const ADDRESS_LABEL = /^(?:vtc|p\.?o\.?|post office|sub[\s-]*district|district|dist|state|pin\s*code|pincode|pin|landmark|locality|street|house|address)\s*[:\-.]?\s*/i;
const RELATION = /^(c\/o|s\/o|d\/o|w\/o|h\/o)\s*[:\-.]?\s*/i;
// OCR often reads the "O" of S/O as a zero
const normaliseRelations = (s: string) => s.replace(/\b([CSDWH])\s*\/\s*[O0o]\b/gi, (_m, r: string) => `${r.toUpperCase()}/O`);

/** Turn raw address lines into "S/O X, 12, Street, Town, District, State - 560001". */
export const formatAddress = (rawLines: string[]): string | undefined => {
  const parts: string[] = [];
  const seen = new Set<string>();
  let pin: string | undefined;
  let pendingRelation: string | undefined; // "S/O," printed before the name
  for (const raw of rawLines) {
    for (let token of normaliseRelations(raw.replace(/#/g, ' ')).split(',')) {
      token = token.replace(/\s+/g, ' ').trim();
      if (!token) continue;
      const pinMatch = token.match(/\b(\d{3})\s?(\d{3})\b/);
      if (/pin|^\d{3}\s?\d{3}$/i.test(token) && pinMatch) { pin = pinMatch[1] + pinMatch[2]; continue; }
      // "Bengaluru 560043" / "Karnataka - 560 043": split the PIN off the end, keep the place name
      const trailingPin = token.match(/^(.*[A-Za-z].*?)[\s\-–]*\b(\d{3})\s?(\d{3})$/);
      if (trailingPin) { pin = trailingPin[2] + trailingPin[3]; token = trailingPin[1].trim(); }
      token = token.replace(RELATION, (_m, rel: string) => `${rel.toUpperCase()} `).replace(ADDRESS_LABEL, '').trim();
      token = token.replace(/^[\s\-–.:;]+|[\s\-–:;]+$/g, '').trim();
      // Drop empty labels ("PO:"), phone numbers and stray symbols
      if (!/[A-Za-z0-9]/.test(token) || /^\+?\d[\d\s-]{8,}$/.test(token)) continue;
      if (/^[CSDWH]\/O$/.test(token)) { pendingRelation = token; continue; }
      if (pendingRelation) { token = `${pendingRelation} ${token}`; pendingRelation = undefined; }
      const key = token.toLowerCase();
      if (seen.has(key)) continue; // e.g. VTC and Sub District are often the same town
      seen.add(key);
      parts.push(token);
    }
  }
  const address = parts.join(', ') + (pin ? ` - ${pin}` : '');
  return address.length >= 10 ? address : undefined;
};

// A new address row starts a new part (comma) when it begins with a label or is just the PIN;
// otherwise it continues a phrase wrapped onto the next printed line ("Near" / "Primary School").
const STARTS_NEW_PART = /^(?:vtc|p\.?\s?o\b|post office|sub[\s-]*district|district|dist\b|state|pin\s*code|pincode|landmark|[CSDWH]\s*\/\s*[O0o]\b|\d{3}\s?\d{3}$)/i;
export const joinAddressRows = (rows: string[]): string =>
  rows.reduce((acc, row) => {
    row = row.trim();
    if (!row) return acc;
    if (!acc) return row;
    return /[,;]\s*$/.test(acc) || !STARTS_NEW_PART.test(row) ? `${acc} ${row}` : `${acc}, ${row}`;
  }, '');

const ADDRESS_HEADING = /^addr[e3]ss\s*[:;.\-]?$/i;
const NOT_ADDRESS_ROW = /\b(vid|help|uidai|www|gov\.in|1947|enrol|download)\b/i;

/**
 * Card backs print the address twice: the regional-language block on the left and the English
 * block under an "Address:" heading on the right. OCR merges both columns into the same lines, so
 * keep only confident words aligned with (or right of) the English heading, rebuild the rows by
 * position, and stop at the PIN code, a large gap, or the Aadhaar number / helpline footer.
 */
export const columnAddress = (lines: OcrLine[]): string | undefined => {
  const words = lines.flatMap(l => l.words || []).filter(w => w && typeof w.x0 === 'number');
  const heading = words.find(w => ADDRESS_HEADING.test(w.text.trim()) && w.confidence >= 50);
  if (!heading) return undefined;
  const h = Math.max(4, heading.y1 - heading.y0);
  const left = heading.x0 - h * 1.2;
  const mid = (w: OcrWord) => (w.y0 + w.y1) / 2;
  const headingMid = mid(heading);

  const body = words
    .filter(w => w !== heading && w.confidence >= MIN_WORD_CONFIDENCE && /[A-Za-z0-9]/.test(w.text))
    .filter(w => w.x0 >= left)
    // Same row as the heading (text after "Address:") or anywhere below it
    .filter(w => (Math.abs(mid(w) - headingMid) < h * 0.6 && w.x0 > heading.x1) || mid(w) > headingMid + h * 0.6)
    .sort((a, b) => mid(a) - mid(b) || a.x0 - b.x0);

  // Group into printed rows by vertical position
  const rows: OcrWord[][] = [];
  for (const w of body) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(mid(w) - mid(row[0])) < h * 0.6) row.push(w);
    else rows.push([w]);
  }

  const out: string[] = [];
  let lastMid = headingMid;
  for (const row of rows) {
    const text = cleanLine(row.sort((a, b) => a.x0 - b.x0).map(w => w.text).join(' '));
    const rowMid = mid(row[0]);
    if (rowMid - lastMid > h * 2.8) break; // big gap: the address block has ended
    if (NOT_ADDRESS_ROW.test(text) || /\b\d{4}\s\d{4}\s\d{4}\b/.test(text)) break;
    out.push(text);
    lastMid = rowMid;
    if (/\b\d{3}\s?\d{3}\s*[,.]?\s*$/.test(text) || out.length >= 8) break; // PIN closes the address
  }
  return out.length ? formatAddress([joinAddressRows(out)]) : undefined;
};

/**
 * Merge the words of several OCR passes over the SAME prepared image size into one set:
 * where passes read the same spot, keep the more confident reading (and its comma, if
 * either pass saw one). Each pass tends to miss different words, so the merge reads
 * more of the address than any single pass.
 */
export const mergePassWords = (passes: OcrLine[][]): OcrLine[] => {
  const all = passes.flatMap(lines => lines.flatMap(l => l.words || [])).filter(w => w && typeof w.x0 === 'number');
  const overlaps = (a: OcrWord, b: OcrWord) => {
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return ox > 0.5 * Math.min(a.x1 - a.x0, b.x1 - b.x0) && oy > 0.5 * Math.min(a.y1 - a.y0, b.y1 - b.y0);
  };
  const core = (t: string) => t.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const kept: OcrWord[] = [];
  for (const w of [...all].sort((a, b) => b.confidence - a.confidence)) {
    const twin = kept.find(k => overlaps(k, w));
    if (!twin) { kept.push({ ...w }); continue; }
    if (core(twin.text) === core(w.text) && /,$/.test(w.text) && !/,$/.test(twin.text)) twin.text += ',';
  }
  return [{ words: kept }];
};

/** Higher is better: a PIN code and real words count, OCR fragments count against. */
export const addressScore = (address?: string): number => {
  if (!address) return -1;
  const words = address.replace(/ - \d{6}$/, '').split(/[\s,]+/).filter(Boolean);
  const real = words.filter(w => /^[A-Za-z][A-Za-z.]{2,}$/.test(w) && /[aeiouAEIOU]/.test(w)).length;
  const junk = words.filter(w => /[A-Za-z]/.test(w) && !(/^[A-Za-z][A-Za-z.]{2,}$/.test(w) && /[aeiouAEIOU]/.test(w)) && !/^\d+[A-Za-z]{0,2}$/.test(w) && !/^[CSDWH]\/O$/.test(w) && w.length > 1).length;
  return (/ - \d{6}$/.test(address) ? 10 : 0) + real - 2 * junk;
};

/** The most complete, least noisy of several candidate addresses (e.g. one per OCR pass). */
export const bestAddress = (candidates: Array<string | undefined>): string | undefined =>
  candidates.filter(Boolean).sort((a, b) => addressScore(b) - addressScore(a))[0];

// Lines on bills/agreements that are never part of an address
const NOT_ADDRESS = /(bill|amount|due|date|units|\brs\.?\b|₹|inr|consumer|account|a\/c|meter|tariff|invoice|total|reading|period|kwh|gst|phone|mobile|tel\b|e-?mail|www\.|http|customer id|connection|sanction|load|receipt|payment|balance|arrears|rent\b|agreement|landlord|tenant|witness|stamp|signature|page \d|situated|residing|premises|between|hereinafter)/i;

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

/** "Address: …" up to the PIN code, from confidence-filtered text (no word positions available). */
const labelledAddress = (lines: string[]): string | undefined => {
  const m = lines.join('\n').match(/addr[e3]ss\s*[:\-;.]?\s*([\s\S]{10,300}?\b\d{3}\s?\d{3}\b)/i);
  return m ? formatAddress([joinAddressRows(m[1].split('\n'))]) : undefined;
};

/**
 * Generic address proof (electricity/water/gas bill, rental agreement, bank statement…).
 * Uses an "Address:" heading if present; otherwise finds the PIN code (preferring Karnataka 56xxxx)
 * and takes the address-like lines just above it.
 */
export const extractAddressProof = (lines: string[], _text: string, ocrLines?: OcrLine[]) => {
  let address = (ocrLines && columnAddress(ocrLines)) || labelledAddress(lines);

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

// ---------------------------------------------------------------------------
// Bangalore (local) address check
// ---------------------------------------------------------------------------

// Bengaluru / Bangalore / Bengalooru, including common OCR slips ("Bengalur", "Bangalor")
const BANGALORE_WORD = /\bb[ae]ng[ae]l[ou]{1,2}r[ue]?\b/i;

export type AddressLocality = 'bangalore' | 'outside' | 'unknown';

/**
 * Is this a Bangalore address? Decided by PIN code when there is one:
 * 560xxx is Bengaluru city; 561xxx/562xxx are only counted when the address
 * also names Bengaluru (Anekal, Hoskote, Devanahalli…), since those ranges
 * also cover other Karnataka districts. Without a PIN, the city name decides.
 */
export const addressLocality = (address?: string | null): AddressLocality => {
  const text = (address || '').trim();
  if (text.length < 6) return 'unknown';
  const pins = [...text.matchAll(/(?<!\d)([1-9]\d{2})\s?(\d{3})(?!\d)/g)].map(m => m[1] + m[2]);
  const pin = pins[pins.length - 1];
  const namesBangalore = BANGALORE_WORD.test(text);
  if (pin) {
    if (pin.startsWith('560')) return 'bangalore';
    if ((pin.startsWith('561') || pin.startsWith('562')) && namesBangalore) return 'bangalore';
    return 'outside';
  }
  return namesBangalore ? 'bangalore' : 'unknown';
};

// ---------------------------------------------------------------------------
// Aadhaar and PAN
// ---------------------------------------------------------------------------

export const extractAadhaar = (lines: string[], text: string, ocrLines?: OcrLine[]) => {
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

  // Address, best source first:
  //  1. Card back by word position: the English column under "Address:" (drops the regional column).
  //  2. "Address:" heading in the text, up to the PIN code.
  //  3. e-Aadhaar letter: "To" → name → labelled lines (C/O:, VTC:, PO:, District:, State:, PIN Code:).
  const address = bestAddress([ocrLines ? columnAddress(ocrLines) : undefined, labelledAddress(lines)])
    || letterAddress(lines);

  return { idNumber, userName, address, dob: findDob(text) };
};

// OCR often swaps look-alike characters; PAN has a fixed letter/digit pattern so we can repair it.
const toLetter: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '8': 'B', '6': 'G' };
const toDigit: Record<string, string> = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', A: '4', S: '5', B: '8', G: '6', T: '7' };
const repairPan = (raw: string): string =>
  raw.split('').map((ch, i) => (i < 5 || i === 9 ? toLetter[ch] || ch : toDigit[ch] || ch)).join('');

const findPanInText = (lines: string[], text: string): string | undefined => {
  const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
  // Normalize common vertical-bar OCR misreads before stripping punctuation
  const preCleaned = text.replace(/[|!]/g, 'I').replace(/\$/g, 'S');
  const compact = preCleaned.toUpperCase().replace(/[^A-Z0-9\n ]/g, '');

  // 1. Exact 10-char tokens (with lookalike repair)
  for (const token of compact.split(/[\s\n]+/)) {
    if (token.length !== 10) continue;
    const fixed = repairPan(token);
    if (PAN_RE.test(fixed)) return fixed;
  }

  // 2. Prioritize lines near "Permanent Account Number" / "PAN" / "Income Tax", then all lines
  const rawLines = preCleaned.split('\n').map(l => l.trim()).filter(Boolean);
  const anchorIdx = rawLines.findIndex(l => /permanent\s*account|account\s*number|\bpan\b|income\s*tax/i.test(l));
  const prioritized = anchorIdx >= 0
    ? [...rawLines.slice(Math.max(0, anchorIdx), anchorIdx + 6), ...rawLines]
    : rawLines;

  // 3. Exact regex match on space-stripped lines (catches "ABCDE 1234 F", "PERMANENTACCOUNTNUMBERABCDE1234F", etc.)
  for (const line of prioritized) {
    const stripped = line.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const exact = stripped.match(/[A-Z]{5}\d{4}[A-Z]/);
    if (exact) return exact[0];
  }

  // 4. Sliding 10-char window with lookalike repair on each line (and joined adjacent lines)
  const candidates = [...prioritized];
  for (let i = 0; i < rawLines.length - 1; i++) {
    candidates.push(`${rawLines[i]}${rawLines[i + 1]}`);
  }
  for (const line of candidates) {
    const stripped = line.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (stripped.length < 10) continue;
    for (let i = 0; i <= stripped.length - 10; i++) {
      const fixed = repairPan(stripped.slice(i, i + 10));
      if (PAN_RE.test(fixed)) return fixed;
    }
  }

  return undefined;
};

export const extractPan = (lines: string[], text: string) => {
  const idNumber = findPanInText(lines, text);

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
