export type DocumentMime = 'application/pdf' | 'image/jpeg' | 'image/png';

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const MAGIC = new Uint8Array([0x52, 0x52, 0x44, 0x31]); // RRD1
const HEADER_LENGTH = MAGIC.length + 12 + 1;
const MIME_CODES: Record<DocumentMime, number> = {
  'application/pdf': 1,
  'image/jpeg': 2,
  'image/png': 3,
};

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function detectDocumentMime(bytes: Uint8Array): DocumentMime | null {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) return 'application/pdf';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) return 'image/png';
  return null;
}

export async function importDocumentKey(base64: string): Promise<CryptoKey> {
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  if (bytes.length !== 32) throw new Error('DOCUMENT_ENCRYPTION_KEY must contain 32 random bytes encoded as base64');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptDocument(bytes: Uint8Array, mime: DocumentMime, key: CryptoKey): Promise<Uint8Array> {
  if (bytes.length === 0 || bytes.length > MAX_DOCUMENT_BYTES || detectDocumentMime(bytes) !== mime) {
    throw new Error('Invalid document');
  }

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(HEADER_LENGTH);
  header.set(MAGIC);
  header.set(iv, MAGIC.length);
  header[HEADER_LENGTH - 1] = MIME_CODES[mime];

  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(header) }, key, toArrayBuffer(bytes),
  ));
  const envelope = new Uint8Array(header.length + encrypted.length);
  envelope.set(header);
  envelope.set(encrypted, header.length);
  return envelope;
}

export async function decryptDocument(envelope: Uint8Array, key: CryptoKey): Promise<{ bytes: Uint8Array; mime: DocumentMime }> {
  if (envelope.length < HEADER_LENGTH + 17 || !MAGIC.every((byte, index) => envelope[index] === byte)) {
    throw new Error('Invalid encrypted document');
  }

  const header = envelope.subarray(0, HEADER_LENGTH);
  const mime = (Object.keys(MIME_CODES) as DocumentMime[]).find(value => MIME_CODES[value] === header[HEADER_LENGTH - 1]);
  if (!mime) throw new Error('Unknown document type');

  const iv = header.subarray(MAGIC.length, MAGIC.length + 12);
  const bytes = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(header) }, key, toArrayBuffer(envelope.subarray(HEADER_LENGTH)),
  ));
  if (detectDocumentMime(bytes) !== mime) throw new Error('Document type mismatch');
  return { bytes, mime };
}

export function documentExtension(mime: DocumentMime): string {
  return mime === 'application/pdf' ? 'pdf' : mime === 'image/jpeg' ? 'jpg' : 'png';
}
