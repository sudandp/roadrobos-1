import { assert, assertEquals, assertNotEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { EMAIL_PATTERN, generateCode, generateToken, normaliseEmail, sameText, secretHash, verificationEmail } from './emailVerification.ts';

Deno.test('codes are always 6 digits and vary', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const c = generateCode();
    assert(/^\d{6}$/.test(c), c);
    seen.add(c);
  }
  assert(seen.size > 480);
});

Deno.test('tokens are long, url-safe and unique', () => {
  const a = generateToken();
  assert(/^[A-Za-z0-9_-]{43}$/.test(a), a);
  assertNotEquals(a, generateToken());
});

Deno.test('hash depends on secret, purpose and value', async () => {
  const h = await secretHash('s1', 'code', 'a@b.com:123456');
  assertEquals(h, await secretHash('s1', 'code', 'a@b.com:123456'));
  assertNotEquals(h, await secretHash('s2', 'code', 'a@b.com:123456'));
  assertNotEquals(h, await secretHash('s1', 'token', 'a@b.com:123456'));
  assertNotEquals(h, await secretHash('s1', 'code', 'a@b.com:123457'));
  assert(!h.includes('123456'));
});

Deno.test('email helpers', () => {
  assertEquals(normaliseEmail('  Asha@Gmail.COM '), 'asha@gmail.com');
  assert(EMAIL_PATTERN.test('asha@gmail.com'));
  assert(!EMAIL_PATTERN.test('asha@gmail'));
  assert(sameText('abc', 'abc') && !sameText('abc', 'abd') && !sameText('abc', 'abcd'));
  const m = verificationEmail('042917');
  assert(m.subject.startsWith('042917') && m.text.includes('042917') && m.html.includes('042917'));
});
