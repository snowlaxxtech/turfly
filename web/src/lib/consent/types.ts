export const CONSENT_COOKIE = 'tf_consent';
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
export const CONSENT_EVENT = 'turfly:consent-changed';

export interface ConsentState {
  version: typeof CONSENT_VERSION;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export type ConsentCategory = 'necessary' | 'analytics' | 'marketing';

export const NO_CONSENT: ConsentState = {
  version: CONSENT_VERSION,
  analytics: false,
  marketing: false,
  updatedAt: '',
};

export function createConsent(analytics: boolean, marketing: boolean, now = new Date()): ConsentState {
  return {
    version: CONSENT_VERSION,
    analytics,
    marketing,
    updatedAt: now.toISOString(),
  };
}

export function parseConsent(value: string | null | undefined): ConsentState | null {
  if (!value) return null;
  try {
    const decoded = value.startsWith('%7B') || value.startsWith('%7b') ? decodeURIComponent(value) : value;
    const parsed: unknown = JSON.parse(decoded);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== CONSENT_VERSION) return null;
    if (typeof record.analytics !== 'boolean' || typeof record.marketing !== 'boolean') return null;
    if (typeof record.updatedAt !== 'string') return null;
    return {
      version: CONSENT_VERSION,
      analytics: record.analytics,
      marketing: record.marketing,
      updatedAt: record.updatedAt,
    };
  } catch {
    return null;
  }
}

export function serializeConsent(state: ConsentState): string {
  return JSON.stringify(state);
}

export function readConsentCookie(cookieHeader: string | null | undefined): ConsentState | null {
  if (!cookieHeader) return null;
  for (const chunk of cookieHeader.split(';')) {
    const [name, ...rest] = chunk.trim().split('=');
    if (name === CONSENT_COOKIE) return parseConsent(rest.join('='));
  }
  return null;
}

export function hasAnalyticsConsent(state: ConsentState | null): boolean {
  return Boolean(state?.analytics);
}
