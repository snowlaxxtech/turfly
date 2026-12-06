'use client';

import * as React from 'react';
import Clarity from '@microsoft/clarity';
import { usePathname } from 'next/navigation';
import { useConsent } from '@/components/consent/ConsentProvider';
import {
  buildClarityConsentOptions,
  buildClaritySessionTags,
  buildClaritySmartEvents,
  resolveClarityProjectId,
  shouldEnableClarity,
} from '@/lib/analytics/clarity';
import {
  captureSessionVisitAttribution,
  readSessionVisitAttribution,
} from '@/lib/analytics/booking-channels';

/**
 * Privacy-hardened Microsoft Clarity integration using `@microsoft/clarity`.
 *
 * - Initializes via `Clarity.init(projectId)` strictly on allowed public routes
 *   (never on auth, OTP, payment, checkout, booking-pass, owner, or admin routes).
 * - Synchronizes user cookie preferences with `Clarity.consentV2(...)`.
 * - Tags public sessions via `Clarity.setTag(...)` with non-PII attribution
 *   (subdomain slug, AI engines, Google Business Profile/Maps, UTM campaign IDs).
 * - Emits smart events (`Clarity.event`) and upgrades AI-referred sessions
 *   (`Clarity.upgrade`) without ever sending PII to `Clarity.identify`.
 */
export function MicrosoftClarity() {
  const pathname = usePathname();
  const { ready, consent, analytics, marketing } = useConsent();
  const initializedRef = React.useRef(false);
  const firedEventsRef = React.useRef(new Set<string>());

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!shouldEnableClarity(pathname)) return;

    try {
      if (!initializedRef.current) {
        Clarity.init(resolveClarityProjectId());
        initializedRef.current = true;
      }

      if (typeof (window as Window & { clarity?: unknown }).clarity !== 'function') {
        return;
      }

      const attribution =
        captureSessionVisitAttribution() ?? readSessionVisitAttribution();
      const hostname = window.location.hostname;

      const tags = buildClaritySessionTags({ hostname, attribution });
      for (const [key, value] of Object.entries(tags)) {
        Clarity.setTag(key, value);
      }

      const plan = buildClaritySmartEvents({ hostname, attribution });
      for (const eventName of plan.events) {
        if (!firedEventsRef.current.has(eventName)) {
          Clarity.event(eventName);
          firedEventsRef.current.add(eventName);
        }
      }
      if (plan.upgradeReason && !firedEventsRef.current.has(`upgrade:${plan.upgradeReason}`)) {
        Clarity.upgrade(plan.upgradeReason);
        firedEventsRef.current.add(`upgrade:${plan.upgradeReason}`);
      }
    } catch {
      // Analytics must never interrupt user navigation.
    }
  }, [pathname]);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !initializedRef.current) return;
    if (!shouldEnableClarity(pathname)) return;
    if (!ready || !consent) return;
    if (typeof (window as Window & { clarity?: unknown }).clarity !== 'function') return;

    try {
      Clarity.consentV2(buildClarityConsentOptions({ analytics, marketing }));
    } catch {
      // Ignore consent sync errors in restricted browsers.
    }
  }, [pathname, ready, consent, analytics, marketing]);

  return null;
}
