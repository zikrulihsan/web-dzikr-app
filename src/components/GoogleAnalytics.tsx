'use client';

import Script from 'next/script';
import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { GA_MEASUREMENT_ID, trackPageView } from '@/lib/analytics';

/** Reports a page_view on the first load and on every client-side navigation. */
function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = searchParams?.toString();
    trackPageView(pathname + (query ? `?${query}` : ''));
  }, [pathname, searchParams]);

  return null;
}

// Only loaded when a measurement ID is configured, so forks and local runs
// never report to someone else's property.
export default function GoogleAnalytics() {
  if (!GA_MEASUREMENT_ID) return null;

  return (
    <>
      {/* gtag itself is set up by src/lib/analytics on first use. */}
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      />
      {/* useSearchParams needs a Suspense boundary to keep pages statically rendered. */}
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
    </>
  );
}
