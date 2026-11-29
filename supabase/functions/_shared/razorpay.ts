// Minimal Razorpay REST client for Edge Functions.
// Docs: https://razorpay.com/docs/api/payments/fetch-with-id/
//       https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/

const API = 'https://api.razorpay.com/v1';

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed' | string;
}

export class RazorpayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RazorpayError';
  }
}

export function razorpayKeys() {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) throw new RazorpayError('Razorpay keys not configured');
  return { keyId, keySecret, auth: `Basic ${btoa(`${keyId}:${keySecret}`)}` };
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  return new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));
}

/** Constant-time HMAC-SHA256 check of a hex signature over `message`. */
export async function verifyHmacSha256(message: string, signatureHex: unknown, secret: string): Promise<boolean> {
  if (typeof signatureHex !== 'string') return false;
  const sig = hexToBytes(signatureHex);
  if (!sig) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  return crypto.subtle.verify('HMAC', key, sig, new TextEncoder().encode(message));
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { auth } = razorpayKeys();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.error) {
    console.error('Razorpay API error:', res.status, body?.error?.code ?? 'unknown');
    throw new RazorpayError(body?.error?.description ?? `Razorpay request failed (${res.status})`);
  }
  return body as T;
}

export function createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  return call<{ id: string; amount: number; currency: string }>('/orders', {
    method: 'POST',
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40), notes }),
  });
}

export function fetchPayment(paymentId: string) {
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(paymentId)) throw new RazorpayError('Invalid payment id');
  return call<RazorpayPayment>(`/payments/${paymentId}`);
}

export function capturePayment(paymentId: string, amountPaise: number) {
  return call<RazorpayPayment>(`/payments/${paymentId}/capture`, {
    method: 'POST',
    body: JSON.stringify({ amount: amountPaise, currency: 'INR' }),
  });
}

/**
 * Confirms with Razorpay that `paymentId` belongs to `orderId`, is for exactly
 * `amountPaise` INR, and is captured (capturing it if only authorized).
 */
export async function confirmCapturedPayment(paymentId: string, orderId: string, amountPaise: number): Promise<RazorpayPayment> {
  let payment = await fetchPayment(paymentId);
  if (payment.order_id !== orderId) throw new RazorpayError('Payment does not belong to this order');
  if (payment.currency !== 'INR' || payment.amount !== amountPaise) throw new RazorpayError('Payment amount mismatch');
  if (payment.status === 'authorized') payment = await capturePayment(paymentId, amountPaise);
  if (payment.status !== 'captured') throw new RazorpayError(`Payment is not captured (status: ${payment.status})`);
  if (payment.amount !== amountPaise) throw new RazorpayError('Payment amount mismatch');
  return payment;
}
