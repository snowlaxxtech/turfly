'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import {
  buildClaritySessionTags,
  CLARITY_SCRIPT_URL,
  shouldEnableClarity,
} from '@/lib/analytics/clarity';
import {
  captureSessionVisitAttribution,
  readSessionVisitAttribution,
} from '@/lib/analytics/booking-channels';

type ClarityQueueFn = ((...args: unknown[]) => void) & { q?: unknown[][] };

declare global {
  interface Window {
    clarity?: ClarityQueueFn;
  }
}

const SCRIPT_ID = 'bookturfly-ms-clarity';

/**
 * Privacy-hardened Microsoft Clarity loader (`zop3wpxfrx`).
 *
 * - Never mounts on auth, OTP, payment, checkout, booking-pass, owner, or admin
 *   routes (zero capture of passwords, OTPs, guest passes, or private consoles).
 * - Tags public sessions with non-PII traffic attribution (Google Maps, ChatGPT,
 *   Gemini, Perplexity, Claude, Instagram, WhatsApp, subdomain vs platform).
 */
export function MicrosoftClarity() {
  const pathname = usePathname();

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!shouldEnableClarity(pathname)) return;

    if (typeof window.clarity !== 'function') {
      const clarityStub: ClarityQueueFn = (...args: unknown[]) => {
        clarityStub.q = clarityStub.q || [];
        clarityStub.q.push(args);
      };
      window.clarity = clarityStub;
    }

    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.async = true;
      script.src = CLARITY_SCRIPT_URL;
      const firstScript = document.getElementsByTagName('script')[0];
      if (firstScript?.parentNode) {
        firstScript.parentNode.insertBefore(script, firstScript);
      } else {
        document.head.appendChild(script);
      }
    }

    const attribution =
      captureSessionVisitAttribution() ?? readSessionVisitAttribution();
    const tags = buildClaritySessionTags({
      hostname: window.location.hostname,
      attribution,
    });

    try {
      for (const [key, value] of Object.entries(tags)) {
        window.clarity?.('set', key, value);
      }
    } catch {
      // Analytics must never interrupt user navigation.
    }
  }, [pathname]);

  return null;
}
