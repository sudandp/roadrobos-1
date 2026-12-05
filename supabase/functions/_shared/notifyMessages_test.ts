import { assert, assertEquals, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { type BookingNotice, customerEmail, locationText, parseEmailList, prettyDate, staffEmail, telegramText } from './notifyMessages.ts';

const booking: BookingNotice = {
  bookingRef: 'BK1796446847566QVMO',
  customerName: 'Asha <script>',
  customerEmail: 'asha@example.com',
  customerPhone: '9000000000',
  bikeName: 'Zelio Eeva E (Red)',
  pickupLocation: 'Babusapalya',
  city: 'Bangalore',
  pickupDate: '2026-12-05',
  pickupTime: '10:30',
  dropDate: '2026-12-05',
  dropTime: '11:30',
  totalPayable: 62,
  paymentMode: 'ONLINE',
};

Deno.test('prettyDate formats ISO dates and passes others through', () => {
  assertEquals(prettyDate('2026-12-05'), '5 Dec 2026');
  assertEquals(prettyDate('05/12/2026'), '05/12/2026');
  assertEquals(prettyDate(''), '');
});

Deno.test('locationText handles JSON string and object forms', () => {
  assertEquals(locationText('Babusapalya'), 'Babusapalya');
  assertEquals(locationText({ name: 'HSR Hub' }), 'HSR Hub');
  assertEquals(locationText(null), '');
});

Deno.test('customer email escapes HTML and includes booking details', () => {
  const m = customerEmail(booking, { email: 'support@roadrobos.com', phone: '+91-9844991225' });
  assertStringIncludes(m.subject, 'BK1796446847566QVMO');
  assertStringIncludes(m.html, 'Asha &lt;script&gt;');
  assert(!m.html.includes('<script>'));
  assertStringIncludes(m.text, 'Paid online (₹62)');
  assertStringIncludes(m.text, '+91-9844991225');
});

Deno.test('staff email and telegram carry contact and cash amount', () => {
  const cash = { ...booking, paymentMode: 'CASH' };
  assertStringIncludes(staffEmail(cash).subject, '[CASH]');
  assertStringIncludes(staffEmail(cash).text, '9000000000');
  const t = telegramText(cash);
  assertStringIncludes(t, 'Pay at pickup: ₹62 (cash)');
  assertStringIncludes(t, '@ Babusapalya, Bangalore');
});

Deno.test('parseEmailList keeps valid unique addresses', () => {
  assertEquals(parseEmailList('A@x.com, b@y.com;a@x.com bad'), ['a@x.com', 'b@y.com']);
  assertEquals(parseEmailList(undefined), []);
});
