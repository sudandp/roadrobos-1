import { decryptDocument, detectDocumentMime, encryptDocument, importDocumentKey } from './crypto.ts';

function randomKey(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
}

async function mustReject(action: () => Promise<unknown>): Promise<void> {
  try {
    await action();
  } catch {
    return;
  }
  throw new Error('Expected decryption to reject');
}

Deno.test('encrypts and decrypts a document with a fresh IV', async () => {
  const key = await importDocumentKey(randomKey());
  const original = new TextEncoder().encode('%PDF-1.7\nprivate document');
  const first = await encryptDocument(original, 'application/pdf', key);
  const second = await encryptDocument(original, 'application/pdf', key);
  if (first.toString() === second.toString()) throw new Error('IV was reused');
  if (first.toString().includes(original.toString())) throw new Error('Plaintext appears in stored object');

  const opened = await decryptDocument(first, key);
  if (opened.mime !== 'application/pdf' || new TextDecoder().decode(opened.bytes) !== new TextDecoder().decode(original)) {
    throw new Error('Round trip changed the document');
  }
});

Deno.test('rejects a wrong key and modified ciphertext or metadata', async () => {
  const key = await importDocumentKey(randomKey());
  const envelope = await encryptDocument(new TextEncoder().encode('%PDF-1.7\nprivate'), 'application/pdf', key);
  const wrongKey = await importDocumentKey(randomKey());
  await mustReject(() => decryptDocument(envelope, wrongKey));
  const changedCiphertext = envelope.slice();
  changedCiphertext[changedCiphertext.length - 1] ^= 1;
  await mustReject(() => decryptDocument(changedCiphertext, key));
  const changedMetadata = envelope.slice();
  changedMetadata[16] = 2;
  await mustReject(() => decryptDocument(changedMetadata, key));
});

Deno.test('accepts only supported document signatures', () => {
  if (detectDocumentMime(new TextEncoder().encode('<script>')) !== null) throw new Error('Unsupported file was accepted');
  if (detectDocumentMime(new TextEncoder().encode('%PDF-1.7')) !== 'application/pdf') throw new Error('PDF was rejected');
});
