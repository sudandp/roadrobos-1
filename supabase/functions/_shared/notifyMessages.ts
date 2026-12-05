// Builds the "booking received" messages: confirmation email to the customer,
// alert email to staff, and a Telegram alert for staff phones. Pure functions
// so they can be unit tested without SMTP or network access.

export interface BookingNotice {
  bookingRef: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  bikeName: string;
  pickupLocation: string;
  city: string;
  pickupDate: string;
  pickupTime: string;
  dropDate: string;
  dropTime: string;
  totalPayable: number;
  paymentMode: string; // ONLINE | CASH
}

export interface SupportContact {
  email: string;
  phone: string;
}

export interface EmailMessage {
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** "2026-12-05" → "5 Dec 2026"; anything else is returned unchanged. */
export function prettyDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!m) return value || '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : value;
}

/** bookings.pickup_location is JSONB: usually a JSON string, sometimes an object. */
export function locationText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    return String(v.name ?? v.address ?? v.label ?? '');
  }
  return '';
}

const paymentLine = (b: BookingNotice) =>
  b.paymentMode === 'ONLINE' ? `Paid online (${rupees(b.totalPayable)})` : `Pay at pickup: ${rupees(b.totalPayable)} (cash)`;

function rows(b: BookingNotice): [string, string][] {
  const where = [b.pickupLocation, b.city].filter(Boolean).join(', ');
  return [
    ['Booking ID', b.bookingRef],
    ['Bike', b.bikeName],
    ['Pickup', `${prettyDate(b.pickupDate)} ${b.pickupTime}`.trim()],
    ['Drop-off', `${prettyDate(b.dropDate)} ${b.dropTime}`.trim()],
    ...(where ? [['Pickup hub', where] as [string, string]] : []),
    ['Payment', paymentLine(b)],
  ];
}

function htmlTable(r: [string, string][]): string {
  return `<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:14px">${r
    .map(([k, v]) => `<tr><td style="color:#64748b;padding-right:16px">${escapeHtml(k)}</td><td style="color:#0f172a;font-weight:600">${escapeHtml(v)}</td></tr>`)
    .join('')}</table>`;
}

const wrap = (body: string) =>
  `<!DOCTYPE html><html><body style="margin:0;background:#f6f7f5;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#ffffff;border-radius:12px;padding:24px;border:1px solid #e2e8f0">${body}</div></div></body></html>`;

export function customerEmail(b: BookingNotice, contact: SupportContact): EmailMessage {
  const r = rows(b);
  const help = [contact.phone && `call ${contact.phone}`, contact.email && `email ${contact.email}`].filter(Boolean).join(' or ');
  const helpLine = help ? `Questions? ${help} with your booking ID.` : 'Questions? Reply to this email with your booking ID.';
  const bring = 'Please bring your original driving licence and Aadhaar card at pickup.';
  const text = [
    `Hi ${b.customerName},`,
    '',
    'Your RoAd RoBo\'s booking is confirmed.',
    '',
    ...r.map(([k, v]) => `${k}: ${v}`),
    '',
    bring,
    helpLine,
    '',
    'Ride safe,',
    'RoAd RoBo\'s',
  ].join('\n');
  const html = wrap(
    `<h2 style="margin:0 0 4px;color:#04241C">Booking confirmed</h2>` +
      `<p style="margin:0 0 16px;color:#334155">Hi ${escapeHtml(b.customerName)}, your RoAd RoBo's booking is confirmed.</p>` +
      htmlTable(r) +
      `<p style="color:#334155;margin:16px 0 4px">${escapeHtml(bring)}</p>` +
      `<p style="color:#64748b;margin:0">${escapeHtml(helpLine)}</p>`,
  );
  return { subject: `Booking confirmed: ${b.bikeName} on ${prettyDate(b.pickupDate)} (${b.bookingRef})`, text, html };
}

export function staffEmail(b: BookingNotice): EmailMessage {
  const r: [string, string][] = [
    ['Customer', b.customerName],
    ['Phone', b.customerPhone],
    ['Email', b.customerEmail],
    ...rows(b),
  ];
  const text = ['New booking received.', '', ...r.map(([k, v]) => `${k}: ${v}`)].join('\n');
  const html = wrap(`<h2 style="margin:0 0 16px;color:#04241C">New booking received</h2>${htmlTable(r)}`);
  const tag = b.paymentMode === 'ONLINE' ? 'PAID' : 'CASH';
  return { subject: `New booking [${tag}] ${b.bikeName} – ${prettyDate(b.pickupDate)} ${b.pickupTime} – ${b.customerName}`, text, html };
}

/** Plain text (no parse_mode), so customer-entered text needs no escaping. */
export function telegramText(b: BookingNotice): string {
  const where = [b.pickupLocation, b.city].filter(Boolean).join(', ');
  return [
    `🛵 New booking ${b.bookingRef}`,
    `${b.customerName} · ${b.customerPhone}`,
    `Bike: ${b.bikeName}`,
    `Pickup: ${prettyDate(b.pickupDate)} ${b.pickupTime}${where ? ` @ ${where}` : ''}`,
    `Drop-off: ${prettyDate(b.dropDate)} ${b.dropTime}`,
    paymentLine(b),
  ].join('\n');
}

/** "a@x.com, b@y.com" → valid, de-duplicated addresses. */
export function parseEmailList(value: string | undefined | null): string[] {
  const seen = new Set<string>();
  for (const part of (value ?? '').split(/[,;\s]+/)) {
    const e = part.trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) seen.add(e);
  }
  return [...seen];
}
