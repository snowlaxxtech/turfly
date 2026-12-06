import { describe, expect, it } from 'vitest';
import {
  ATTRIBUTION_COOKIE_NAME,
  type Attribution,
  attributionToContext,
  buildAttributionCookie,
  extractReferrerHost,
  parseAttribution,
  parseAttributionCookieValue,
  readAttributionCookie,
  sanitizeAttributionValue,
  serializeAttribution,
} from './attribution';

const NOW = new Date('2026-11-01T00:00:00.000Z');

describe('UTM and referrer attribution', () => {
  it('normalises and bounds UTM values', () => {
    const parsed = parseAttribution({
      search: '?utm_source=Instagram&utm_medium=Social&utm_campaign=Summer%20Cup&utm_term=Turf%20Booking',
      referrer: 'https://www.google.com/search?q=turf+booking',
      siteHost: 'turfly.in',
      now: NOW,
    });

    expect(parsed).toMatchObject({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'summer_cup',
      utm_term: 'turf_booking',
      referrer_host: 'google.com',
      captured_at: NOW.toISOString(),
    });
    expect(attributionToContext(parsed).source).toBe('social');
  });

  it('ignores same-site referrers', () => {
    expect(
      parseAttribution({
        search: '',
        referrer: 'https://turfly.in/venues/demo',
        siteHost: 'turfly.in',
      })
    ).toBeNull();
    expect(
      parseAttribution({
        search: '',
        referrer: 'https://owner.turfly.in/venues/demo',
        siteHost: 'turfly.in',
      })
    ).toBeNull();
  });

  it('stores only an external referrer host, never path or query', () => {
    const parsed = parseAttribution({
      search: '',
      referrer: 'https://www.instagram.com/p/abc?email=person%40example.com',
      siteHost: 'turfly.in',
    });
    expect(parsed?.referrer_host).toBe('instagram.com');
    expect(JSON.stringify(parsed)).not.toContain('person@example.com');
    expect(JSON.stringify(parsed)).not.toContain('/p/abc');
  });

  it('rejects email/phone-shaped attribution values', () => {
    expect(sanitizeAttributionValue('person@example.com')).toBeNull();
    expect(sanitizeAttributionValue('+91 98765 43210')).toBeNull();
    expect(
      parseAttribution({
        search: '?utm_campaign=person%40example.com&utm_source=instagram',
        siteHost: 'turfly.in',
        now: NOW,
      })?.utm_campaign
    ).toBeUndefined();
    expect(
      parseAttribution({ search: '?utm_source=9876543210', siteHost: 'turfly.in' })
    ).toBeNull();
  });

  it('bounds values and ignores IP/localhost referrers', () => {
    expect(sanitizeAttributionValue('a'.repeat(200))).toHaveLength(80);
    expect(extractReferrerHost('https://127.0.0.1/path', 'turfly.in')).toBeNull();
    expect(extractReferrerHost('https://localhost/path', 'turfly.in')).toBeNull();
    expect(extractReferrerHost('not a url', 'turfly.in')).toBeNull();
  });

  it('maps channels without inventing a source', () => {
    expect(attributionToContext(null)).toEqual({});
    expect(
      attributionToContext({
        utm_source: 'google_ads',
        utm_medium: 'cpc',
        captured_at: NOW.toISOString(),
      }).source
    ).toBe('paid');
    expect(
      attributionToContext({
        referrer_host: 'google.com',
        captured_at: NOW.toISOString(),
      }).source
    ).toBe('organic');
  });

  it('round-trips a bounded, host-only, SameSite cookie', () => {
    const attribution: Attribution = {
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'summer_cup',
      captured_at: NOW.toISOString(),
    };

    const encoded = serializeAttribution(attribution);
    expect(encoded).toBeTruthy();
    expect(encoded!.length).toBeLessThanOrEqual(512);

    const cookie = buildAttributionCookie(attribution, { secure: true });
    expect(cookie).toContain(`${ATTRIBUTION_COOKIE_NAME}=`);
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=');
    expect(cookie).toContain('Secure');
    expect(cookie).not.toContain('Domain=');

    expect(readAttributionCookie(`other=1; ${cookie}`)).toMatchObject({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'summer_cup',
    });
  });

  it('rejects malformed, oversized and non-attribution cookie values', () => {
    expect(parseAttributionCookieValue('%7Bbad-json')).toBeNull();
    expect(readAttributionCookie('tf_attr=')).toBeNull();
    expect(parseAttributionCookieValue('x'.repeat(2_000))).toBeNull();

    const oversized: Attribution = {
      utm_source: 'a'.repeat(80),
      utm_medium: 'b'.repeat(80),
      utm_campaign: 'c'.repeat(80),
      utm_term: 'd'.repeat(80),
      utm_content: 'e'.repeat(80),
      referrer_host: `${'f'.repeat(60)}.com`,
      captured_at: NOW.toISOString(),
    };
    expect(serializeAttribution(oversized)).toBeNull();
    expect(buildAttributionCookie(oversized)).toBeNull();
  });

  it('captures platform, ref, src, cid, and click-ID query params while dropping PII', () => {
    expect(
      parseAttribution({
        search: '?platform=gemini&cid=monsoon_cup',
        siteHost: 'greenlane.bookturfly.in',
        now: NOW,
      })
    ).toMatchObject({
      utm_source: 'gemini',
      utm_campaign: 'monsoon_cup',
    });

    expect(
      parseAttribution({
        search: '?ref=chatgpt.com&ref_id=turf_list_1',
        siteHost: 'greenlane.bookturfly.in',
        now: NOW,
      })
    ).toMatchObject({
      utm_source: 'chatgpt.com',
      utm_campaign: 'turf_list_1',
    });

    expect(
      parseAttribution({
        search: '?gclid=EAIaIQobChMI123456',
        siteHost: 'greenlane.bookturfly.in',
        now: NOW,
      })
    ).toMatchObject({
      utm_source: 'google_ads',
      utm_medium: 'cpc',
    });

    expect(
      parseAttribution({
        search: '?src=player@example.com&cid=+919876543210',
        siteHost: 'greenlane.bookturfly.in',
        now: NOW,
      })
    ).toBeNull();
  });
});
