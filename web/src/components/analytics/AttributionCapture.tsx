'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { captureAttributionFromLocation } from '@/lib/analytics/attribution';
import { captureSessionVisitAttribution } from '@/lib/analytics/booking-channels';
import { useConsent } from '@/components/consent/ConsentProvider';

/**
 * Invisible first-party UTM/referrer capture. Mount once in the public layout.
 * Always captures non-PII session channel attribution for booking source reporting,
 * and stores the 30-day `tf_attr` cookie when marketing consent is enabled.
 */
export function AttributionCapture() {
  const pathname = usePathname();
  const { ready, marketing } = useConsent();

  useEffect(() => {
    captureSessionVisitAttribution();
    if (ready && marketing) captureAttributionFromLocation();
  }, [pathname, ready, marketing]);

  return null;
}
