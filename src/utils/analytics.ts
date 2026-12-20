declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

let initializedMeasurementId = '';
const recentEventTimes = new Map<string, number>();

export function initAnalytics(measurementId?: string) {
  if (typeof window === 'undefined') return;
  const id = (measurementId || import.meta.env.VITE_GA4_MEASUREMENT_ID || '').trim();
  if (!id || !/^G-[A-Z0-9]+$/i.test(id) || initializedMeasurementId === id) return;

  initializedMeasurementId = id;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });

  if (!document.querySelector(`script[data-ga4="${id}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.setAttribute('data-ga4', id);
    document.head.appendChild(script);
  }
}

export function trackPageView(path: string, title: string) {
  if (typeof window === 'undefined') return;
  const key = `page_view:${path}`;
  const now = Date.now();
  if ((recentEventTimes.get(key) || 0) + 1500 > now) return;
  recentEventTimes.set(key, now);

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: 'page_view', page_path: path, page_title: title });
  if (typeof window.gtag === 'function' && initializedMeasurementId) {
    window.gtag('event', 'page_view', { page_path: path, page_title: title });
  }
}

/**
 * Fires a PII-free analytics event with short-window deduplication.
 * Never pass phone numbers, emails, Aadhaar/PAN, or customer names.
 */
export function trackConversionEvent(eventName: string, params: Record<string, string | number | boolean> = {}, dedupKey?: string) {
  if (typeof window === 'undefined') return;
  const key = dedupKey ? `${eventName}:${dedupKey}` : `${eventName}:${JSON.stringify(params)}`;
  const now = Date.now();
  if ((recentEventTimes.get(key) || 0) + 2000 > now) return;
  recentEventTimes.set(key, now);

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: eventName, ...params });
  if (typeof window.gtag === 'function' && initializedMeasurementId) {
    window.gtag('event', eventName, params);
  }
}
