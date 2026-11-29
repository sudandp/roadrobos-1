// Server-side booking price. This is the only price that may be charged.
// It mirrors src/utils/pricing.ts and the coupon/platform-fee rules in
// components/BookingPage.tsx; the browser copy is for display only.
//
// All wall-clock arithmetic is done in India Standard Time (UTC+05:30, no DST)
// so weekend surge matches what customers in India see in the browser.

export const WEEKEND_SURGE_RATE = 0.35;
export const PLATFORM_FEE_RATE = 0.02;
const IST_OFFSET_MS = 330 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_RENTAL_HOURS = 3 * 366 * 24;
const PAST_PICKUP_GRACE_MS = 24 * HOUR_MS;

export class PricingError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'PricingError';
  }
}

export interface BikeTariff {
  id: number;
  name?: string | null;
  availability?: string | null;
  total_stock?: number | null;
  booked_count?: number | null;
  available_count?: number | null;
  price_hour: number | null;
  price_day: number | null;
  price_week: number | null;
  price_month: number | null;
  price_quarterly: number | null;
  price_yearly: number | null;
}

export interface OfferRow {
  code: string | null;
  status: string | null;
  discount_percent: number | string | null;
  flat_amount: number | string | null;
  validity_date: string | null;
  min_booking: string | number | null;
  applicable_cities: string[] | null;
  usage_limit_per_user?: number | null;
}

export interface RentalWindow {
  pickupDate: string;
  pickupTime: string;
  dropDate: string;
  dropTime: string;
}

export interface Quote {
  hours: number;
  baseFare: number;
  weekendSurcharge: number;
  discount: number;
  platformFee: number;
  totalPayable: number;
  amountPaise: number;
  offerCode: string | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** IST wall-clock time encoded as a UTC timestamp (so getUTC* returns IST fields). */
export function parseIstWallClock(date: unknown, time: unknown): number {
  if (typeof date !== 'string' || typeof time !== 'string') {
    throw new PricingError('invalid_dates', 'Pickup and drop date/time are required.');
  }
  const d = DATE_RE.exec(date);
  const t = TIME_RE.exec(time);
  if (!d || !t) throw new PricingError('invalid_dates', 'Invalid pickup or drop date/time.');
  const [y, mo, da] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [h, mi, s] = [Number(t[1]), Number(t[2]), Number(t[3] ?? 0)];
  const ms = Date.UTC(y, mo - 1, da, h, mi, s);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== da || h > 23 || mi > 59 || s > 59) {
    throw new PricingError('invalid_dates', 'Invalid pickup or drop date/time.');
  }
  return ms;
}

const nowAsIstWallClock = (now: Date) => now.getTime() + IST_OFFSET_MS;

function weekendFraction(start: number, end: number): number {
  const total = end - start;
  if (total <= 0) return 0;
  let weekendMs = 0;
  let cursor = start;
  while (cursor < end) {
    const c = new Date(cursor);
    const nextMidnight = Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate() + 1);
    const segmentEnd = Math.min(nextMidnight, end);
    const day = c.getUTCDay();
    if (day === 0 || day === 6) weekendMs += segmentEnd - cursor;
    cursor = segmentEnd;
  }
  return weekendMs / total;
}

export function rentalHours(window: RentalWindow, now = new Date()): { start: number; end: number; hours: number } {
  const start = parseIstWallClock(window.pickupDate, window.pickupTime);
  const end = parseIstWallClock(window.dropDate, window.dropTime);
  if (end <= start) throw new PricingError('invalid_dates', 'Drop time must be after pickup time.');
  if (start < nowAsIstWallClock(now) - PAST_PICKUP_GRACE_MS) {
    throw new PricingError('invalid_dates', 'Pickup time is in the past.');
  }
  const hours = (end - start) / HOUR_MS;
  if (hours > MAX_RENTAL_HOURS) throw new PricingError('invalid_dates', 'Rental period is too long.');
  return { start, end, hours };
}

/** Base fare including weekend surge. Same tier order as the browser calculator. */
export function calculateBaseFare(bike: BikeTariff, window: RentalWindow, now = new Date()) {
  const { start, end, hours } = rentalHours(window, now);
  let remaining = hours;
  let base = 0;

  const yearly = num(bike.price_yearly);
  if (yearly) {
    base += Math.floor(remaining / (365 * 24)) * yearly;
    remaining %= 365 * 24;
  }
  const quarterly = num(bike.price_quarterly);
  if (quarterly) {
    base += Math.floor(remaining / (90 * 24)) * quarterly;
    remaining %= 90 * 24;
  }
  base += Math.floor(remaining / (30 * 24)) * num(bike.price_month);
  remaining %= 30 * 24;
  base += Math.floor(remaining / (7 * 24)) * num(bike.price_week);
  remaining %= 7 * 24;
  base += Math.floor(remaining / 24) * num(bike.price_day);
  remaining %= 24;
  base += Math.ceil(remaining) * num(bike.price_hour);

  const weekendSurcharge = Math.round(base * WEEKEND_SURGE_RATE * weekendFraction(start, end));
  return { hours, baseFare: round2(base + weekendSurcharge), weekendSurcharge };
}

/** Throws PricingError('invalid_coupon') unless the offer may be used for this booking. */
export function validateOffer(
  offer: OfferRow | null,
  ctx: { baseTotal: number; hours: number; city: string | null | undefined; now?: Date },
): void {
  const invalid = (msg = 'Invalid or expired coupon code.') => {
    throw new PricingError('invalid_coupon', msg);
  };
  if (!offer || !offer.code) return invalid();
  if (String(offer.status ?? '').toLowerCase() !== 'active') return invalid();

  const validity = DATE_RE.exec(String(offer.validity_date ?? '').trim());
  if (validity) {
    const lastValidMs = Date.UTC(Number(validity[1]), Number(validity[2]) - 1, Number(validity[3]) + 1);
    if (nowAsIstWallClock(ctx.now ?? new Date()) >= lastValidMs) return invalid('This coupon has expired.');
  }

  const minText = String(offer.min_booking ?? '').trim().toLowerCase();
  const minAmount = /^(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)$/.exec(minText);
  const minDuration = /^(\d+(?:\.\d+)?)\s*(day|days|hour|hours|hr|hrs)$/.exec(minText);
  if (minAmount && ctx.baseTotal < Number(minAmount[1])) {
    return invalid(`This coupon needs a minimum booking of ₹${minAmount[1]}.`);
  }
  if (minDuration) {
    const needHours = Number(minDuration[1]) * (minDuration[2].startsWith('d') ? 24 : 1);
    if (ctx.hours < needHours) return invalid(`This coupon needs a minimum booking of ${minText}.`);
  }

  const cities = (offer.applicable_cities ?? []).map((c) => String(c).trim().toLowerCase()).filter(Boolean);
  if (cities.length && !cities.includes('all')) {
    const city = String(ctx.city ?? '').trim().toLowerCase();
    if (!city || !cities.includes(city)) return invalid('This coupon is not valid in your city.');
  }
}

export function quoteBooking(
  bike: BikeTariff,
  window: RentalWindow,
  offer: OfferRow | null,
  city: string | null | undefined,
  now = new Date(),
): Quote {
  const { hours, baseFare, weekendSurcharge } = calculateBaseFare(bike, window, now);
  if (baseFare <= 0) throw new PricingError('no_tariff', 'This bike has no price for the selected period.');

  const addonsCost = 0; // Helmet and insurance are currently free.
  const baseTotal = baseFare + addonsCost;

  let discount = 0;
  if (offer) {
    validateOffer(offer, { baseTotal, hours, city, now });
    const pct = num(offer.discount_percent);
    discount = pct ? (baseTotal * pct) / 100 : num(offer.flat_amount);
    discount = round2(Math.min(discount, baseTotal));
  }

  // Platform fee is 2% of the pre-discount total, as shown in the booking page.
  const platformFee = round2(baseTotal * PLATFORM_FEE_RATE);
  const totalPayable = round2(Math.max(0, baseTotal - discount) + platformFee);

  return {
    hours,
    baseFare,
    weekendSurcharge,
    discount,
    platformFee,
    totalPayable,
    amountPaise: Math.round(totalPayable * 100),
    offerCode: offer?.code ?? null,
  };
}
