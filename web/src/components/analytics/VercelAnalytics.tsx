'use client';

import * as React from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import {
  classifyGrowthCtaClick,
  isVercelAnalyticsEnabled,
  sanitizeVercelAnalyticsEvent,
  sanitizeVercelSpeedInsightsEvent,
  trackVercelEvent,
} from '@/lib/analytics/vercel';

/**
 * Unified, privacy-hardened Vercel Web Analytics & Speed Insights mount.
 *
 * - Injects `@vercel/analytics/next` and `@vercel/speed-insights/next` with
 *   `beforeSend` URL/token/PII scrubbing and private route filtering.
 * - Attaches a single passive delegated click listener to track high-intent
 *   SEO and owner-acquisition CTAs without converting server pages to client
 *   components.
 */
export function VercelAnalytics() {
  React.useEffect(() => {
    if (typeof document === 'undefined' || !isVercelAnalyticsEnabled()) {
      return;
    }

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const trackedEl = target.closest<HTMLElement>('[data-va-event], a[href]');
      if (!trackedEl) return;

      const explicitEvent = trackedEl.getAttribute('data-va-event');
      const explicitLabel = trackedEl.getAttribute('data-va-label');
      const href =
        trackedEl instanceof HTMLAnchorElement
          ? trackedEl.getAttribute('href')
          : trackedEl.closest('a[href]')?.getAttribute('href') ?? null;

      const classified = classifyGrowthCtaClick({
        href,
        explicitEvent,
        explicitLabel,
        currentPathname: window.location.pathname || '/',
      });

      if (classified) {
        trackVercelEvent(classified.name, classified.properties);
      }
    };

    document.addEventListener('click', handleClick, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, []);

  return (
    <>
      <Analytics
        mode="auto"
        debug={false}
        beforeSend={sanitizeVercelAnalyticsEvent}
      />
      <SpeedInsights
        debug={false}
        beforeSend={sanitizeVercelSpeedInsightsEvent}
      />
    </>
  );
}
