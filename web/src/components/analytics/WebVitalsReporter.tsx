'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { initWebVitalsReporting } from '@/lib/analytics/web-vitals';
import { useConsent } from '@/components/consent/ConsentProvider';

/**
 * Invisible RUM client. Mount once in the public layout (the layout owner must
 * add it). It never renders UI, never records sessions and is a no-op on
 * owner/admin/finance/OTP/payment/account routes.
 */
export function WebVitalsReporter() {
  const pathname = usePathname();
  const { ready, analytics } = useConsent();

  useEffect(() => {
    if (!ready || !analytics) return;
    return initWebVitalsReporting({ pathname });
  }, [pathname, ready, analytics]);

  return null;
}
