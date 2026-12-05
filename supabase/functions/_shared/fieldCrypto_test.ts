import { assert, assertEquals, assertRejects } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { decryptField, encryptField, importFieldKey, isEncryptedField, maskedField, normaliseIdNumber } from './fieldCrypto.ts';

const secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));

Deno.test('round trip keeps only letters and digits', async () => {
  const key = await importFieldKey(secret);
  const sealed = await encryptField('1234 5678 9012', key);
  assert(isEncryptedField(sealed));
  assert(sealed.startsWith('enc1:9012:'));
  assert(!sealed.includes('12345678'));
  assertEquals(await decryptField(sealed, key), '123456789012');
});

Deno.test('same value encrypts differently each time', async () => {
  const key = await importFieldKey(secret);
  const a = await encryptField('ABCDE1234F', key);
  const b = await encryptField('ABCDE1234F', key);
  assert(a !== b);
  assertEquals(await decryptField(b, key), 'ABCDE1234F');
});

Deno.test('changing the visible last 4 breaks decryption', async () => {
  const key = await importFieldKey(secret);
  const sealed = await encryptField('123456789012', key);
  const forged = sealed.replace('enc1:9012:', 'enc1:0000:');
  await assertRejects(() => decryptField(forged, key));
});

Deno.test('wrong key cannot decrypt', async () => {
  const sealed = await encryptField('123456789012', await importFieldKey(secret));
  const other = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const otherKey = await importFieldKey(other);
  await assertRejects(() => decryptField(sealed, otherKey));
});

Deno.test('rejects a short key and empty values', async () => {
  await assertRejects(() => importFieldKey(btoa('short')));
  await assertRejects(async () => encryptField(' - ', await importFieldKey(secret)));
});

Deno.test('masking and helpers', () => {
  assertEquals(normaliseIdNumber('abcde-1234f'), 'ABCDE1234F');
  assertEquals(maskedField('1234 5678 9012'), '•••• 9012');
  assertEquals(maskedField(null), null);
  assertEquals(isEncryptedField('123456789012'), false);
});
