/**
 * Thin wrapper around gtag so the rest of the app can report events without
 * caring whether Google Analytics is configured. Every call is a no-op when
 * NEXT_PUBLIC_GA_MEASUREMENT_ID is unset.
 */
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

type EventParams = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Sets up the gtag queue on first use. Commands are queued in dataLayer until
 * gtag.js loads, so events sent before the script arrives are not lost.
 */
function getGtag(): ((...args: unknown[]) => void) | null {
  if (!GA_MEASUREMENT_ID || typeof window === 'undefined') return null;
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      // gtag.js expects the Arguments object itself, not an array.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag('js', new Date());
    // Page views are sent explicitly by trackPageView on every route change.
    window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });
  }
  return window.gtag;
}

export function trackEvent(name: string, params?: EventParams): void {
  getGtag()?.('event', name, params);
}

export function trackPageView(path: string): void {
  getGtag()?.('event', 'page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}
