'use client';

import * as React from 'react';
import { ATTRIBUTION_COOKIE_NAME } from '@/lib/analytics/attribution';
import {
  CONSENT_COOKIE,
  CONSENT_EVENT,
  createConsent,
  parseConsent,
  type ConsentCategory,
  type ConsentState,
} from '@/lib/consent/types';

interface ConsentContextValue {
  ready: boolean;
  consent: ConsentState | null;
  analytics: boolean;
  marketing: boolean;
  save: (next: { analytics: boolean; marketing: boolean }) => Promise<boolean>;
  acceptAnalytics: () => Promise<boolean>;
  acceptAll: () => Promise<boolean>;
  rejectOptional: () => Promise<boolean>;
  has: (category: ConsentCategory) => boolean;
}

const ConsentContext = React.createContext<ConsentContextValue | null>(null);

function readCookie(): ConsentState | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  return match ? parseConsent(match.slice(CONSENT_COOKIE.length + 1)) : null;
}

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false);
  const [consent, setConsent] = React.useState<ConsentState | null>(null);

  React.useEffect(() => {
    setConsent(readCookie());
    setReady(true);
  }, []);

  const save = React.useCallback(async (next: { analytics: boolean; marketing: boolean }) => {
    const response = await fetch('/api/consent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (!response.ok) return false;
    if (!next.marketing && typeof document !== 'undefined') {
      document.cookie = `${ATTRIBUTION_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
    }
    const saved = createConsent(next.analytics, next.marketing);
    setConsent(saved);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: saved }));
    }
    return true;
  }, []);

  const value = React.useMemo<ConsentContextValue>(() => ({
    ready,
    consent,
    analytics: Boolean(consent?.analytics),
    marketing: Boolean(consent?.marketing),
    save,
    acceptAnalytics: () => save({ analytics: true, marketing: false }),
    acceptAll: () => save({ analytics: true, marketing: true }),
    rejectOptional: () => save({ analytics: false, marketing: false }),
    has: (category) => category === 'necessary' || (category === 'analytics' ? Boolean(consent?.analytics) : Boolean(consent?.marketing)),
  }), [ready, consent, save]);

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextValue {
  const context = React.useContext(ConsentContext);
  if (!context) throw new Error('useConsent must be used inside ConsentProvider');
  return context;
}
