import { describe, expect, it } from 'vitest';
import {
  CONSENT_COOKIE,
  createConsent,
  hasAnalyticsConsent,
  parseConsent,
  readConsentCookie,
  serializeConsent,
} from './types';

describe('consent cookie', () => {
  it('round-trips a valid choice', () => {
    const choice = createConsent(true, false, new Date('2026-11-11T12:00:00Z'));
    expect(parseConsent(serializeConsent(choice))).toEqual(choice);
  });

  it('rejects malformed and unsupported versions', () => {
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent('not-json')).toBeNull();
    expect(parseConsent(encodeURIComponent(JSON.stringify({ version: 99, analytics: true, marketing: false })))).toBeNull();
  });

  it('reads the consent cookie from a header without trusting other cookies', () => {
    const choice = createConsent(false, true);
    const header = `theme=dark; ${CONSENT_COOKIE}=${serializeConsent(choice)}; other=value`;
    expect(readConsentCookie(header)).toEqual(choice);
    expect(readConsentCookie('theme=dark')).toBeNull();
  });

  it('only enables analytics when explicitly true', () => {
    expect(hasAnalyticsConsent(null)).toBe(false);
    expect(hasAnalyticsConsent(createConsent(false, true))).toBe(false);
    expect(hasAnalyticsConsent(createConsent(true, false))).toBe(true);
  });
});
