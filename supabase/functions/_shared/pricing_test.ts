import { assertEquals, assertThrows } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { type BikeTariff, type OfferRow, PricingError, quoteBooking, validateOffer } from './pricing.ts';
import { verifyHmacSha256 } from './razorpay.ts';

const bike: BikeTariff = {
  id: 1,
  price_hour: 50,
  price_day: 500,
  price_week: 3000,
  price_month: 10000,
  price_quarterly: 0,
  price_yearly: 0,
};
// Wednesday 2 Dec 2026, 10:00 IST is "now" for every test.
const NOW = new Date('2026-12-02T04:30:00Z');
const window = (pd: string, pt: string, dd: string, dt: string) => ({ pickupDate: pd, pickupTime: pt, dropDate: dd, dropTime: dt });
const offer = (o: Partial<OfferRow>): OfferRow => ({
  code: 'TEST', status: 'Active', discount_percent: 0, flat_amount: 0,
  validity_date: '2026-12-31', min_booking: '', applicable_cities: ['All'], ...o,
});

Deno.test('weekday daily rental: base + 2% platform fee', () => {
  // Thu 10:00 -> Fri 10:00 (no weekend time)
  const q = quoteBooking(bike, window('2026-12-03', '10:00', '2026-12-04', '10:00'), null, 'Bangalore', NOW);
  assertEquals(q.baseFare, 500);
  assertEquals(q.weekendSurcharge, 0);
  assertEquals(q.platformFee, 10);
  assertEquals(q.totalPayable, 510);
  assertEquals(q.amountPaise, 51000);
});

Deno.test('partial hours round up and tiers combine', () => {
  // 1 day + 2.5 h on weekdays -> 500 + 3*50
  const q = quoteBooking(bike, window('2026-12-03', '10:00', '2026-12-04', '12:30'), null, null, NOW);
  assertEquals(q.baseFare, 650);
});

Deno.test('weekend surge uses IST calendar days, not UTC', () => {
  // Sat 05 Dec 00:00 IST -> Sun 06 Dec 00:00 IST is entirely weekend in IST.
  // (In UTC it would start on Friday 18:30 and only be ~77% weekend.)
  const q = quoteBooking(bike, window('2026-12-05', '00:00', '2026-12-06', '00:00'), null, null, NOW);
  assertEquals(q.weekendSurcharge, 175);
  assertEquals(q.baseFare, 675);
});

Deno.test('percent coupon discounts pre-fee total; fee stays on full amount', () => {
  const q = quoteBooking(bike, window('2026-12-03', '10:00', '2026-12-04', '10:00'), offer({ discount_percent: 10 }), null, NOW);
  assertEquals(q.discount, 50);
  assertEquals(q.platformFee, 10);
  assertEquals(q.totalPayable, 460);
});

Deno.test('flat coupon cannot make the fare negative', () => {
  const q = quoteBooking(bike, window('2026-12-03', '10:00', '2026-12-03', '12:00'), offer({ flat_amount: 1000 }), null, NOW);
  assertEquals(q.discount, 100);
  assertEquals(q.totalPayable, 2);
});

Deno.test('expired, inactive, city and minimum rules reject coupons', () => {
  const ctx = { baseTotal: 400, hours: 24, city: 'Chennai', now: NOW };
  const rejects = (o: Partial<OfferRow>) => assertThrows(() => validateOffer(offer(o), ctx), PricingError);
  rejects({ validity_date: '2025-12-31' });
  rejects({ status: 'Disabled' });
  rejects({ applicable_cities: ['Bangalore'] });
  rejects({ min_booking: '₹500' });
  rejects({ min_booking: '2 days' });
  // Valid through the end of its last day, and free-text validity is not a date limit.
  validateOffer(offer({ validity_date: '2026-12-02' }), ctx);
  validateOffer(offer({ validity_date: 'Recurring (weekends)', applicable_cities: ['chennai'] }), ctx);
});

Deno.test('invalid or past dates are rejected', () => {
  const bad = (w: ReturnType<typeof window>) => assertThrows(() => quoteBooking(bike, w, null, null, NOW), PricingError);
  bad(window('2026-12-04', '10:00', '2026-12-03', '10:00'));
  bad(window('2026-02-30', '10:00', '2026-03-01', '10:00'));
  bad(window('2026-11-20', '10:00', '2026-11-21', '10:00'));
  bad(window('2026-12-03', '25:00', '2026-12-04', '10:00'));
});

Deno.test('HMAC signature check accepts only the exact signature', async () => {
  const secret = 'test_secret';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('order_1|pay_1')));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  assertEquals(await verifyHmacSha256('order_1|pay_1', hex, secret), true);
  assertEquals(await verifyHmacSha256('order_1|pay_2', hex, secret), false);
  assertEquals(await verifyHmacSha256('order_1|pay_1', hex.slice(0, 62), secret), false);
  assertEquals(await verifyHmacSha256('order_1|pay_1', null, secret), false);
});
