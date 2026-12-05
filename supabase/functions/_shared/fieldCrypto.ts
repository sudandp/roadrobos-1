// Encrypts short sensitive values (Aadhaar / PAN / ID numbers) before they are
// stored. Format: "enc1:<last4>:<base64url(iv | ciphertext)>". The last 4
// characters stay readable so staff can match an ID without decrypting it; they
// are also bound into the AES-GCM additional data, so they cannot be swapped.
//
// The key is derived (HKDF-SHA-256) from DOCUMENT_ENCRYPTION_KEY, the same
// 32-byte secret that encrypts the uploaded documents, but under its own label,
// so a field ciphertext can never be decrypted as a document or vice versa.

const enc = new TextEncoder();
const dec = new TextDecoder();
const PREFIX = 'enc1';
const PATTERN = /^enc1:([A-Z0-9]{0,4}):([A-Za-z0-9_-]{24,})$/;

const toB64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};
const buf = (bytes: Uint8Array) => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
};

/** Derives the field key from the base64 32-byte secret. */
export async function importFieldKey(secretBase64: string): Promise<CryptoKey> {
  const raw = Uint8Array.from(atob(secretBase64), (c) => c.charCodeAt(0));
  if (raw.length !== 32) throw new Error('DOCUMENT_ENCRYPTION_KEY must contain 32 random bytes encoded as base64');
  const base = await crypto.subtle.importKey('raw', buf(raw), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('roadrobos-field-encryption'), info: enc.encode('id-number-v1') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function fieldKeyFromEnv(): Promise<CryptoKey> {
  const secret = Deno.env.get('DOCUMENT_ENCRYPTION_KEY');
  if (!secret) throw new Error('Document encryption key is not configured');
  return importFieldKey(secret);
}

export const isEncryptedField = (value: unknown): value is string => typeof value === 'string' && PATTERN.test(value);

/** Uppercase letters and digits only: "1234 5678 9012" → "123456789012". */
export const normaliseIdNumber = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function encryptField(value: string, key: CryptoKey): Promise<string> {
  const clean = normaliseIdNumber(value);
  if (!clean) throw new Error('Nothing to encrypt');
  const last4 = clean.slice(-4);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: buf(iv), additionalData: enc.encode(`${PREFIX}:${last4}`) }, key, enc.encode(clean),
  ));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return `${PREFIX}:${last4}:${toB64Url(out)}`;
}

export async function decryptField(value: string, key: CryptoKey): Promise<string> {
  const m = PATTERN.exec(value);
  if (!m) throw new Error('Not an encrypted field');
  const bytes = fromB64Url(m[2]);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: buf(bytes.subarray(0, 12)), additionalData: enc.encode(`${PREFIX}:${m[1]}`) },
    key,
    buf(bytes.subarray(12)),
  );
  return dec.decode(plain);
}

/** "•••• 9012" for display without decrypting. */
export function maskedField(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = PATTERN.exec(value);
  const last4 = m ? m[1] : normaliseIdNumber(value).slice(-4);
  return last4 ? `•••• ${last4}` : null;
}
