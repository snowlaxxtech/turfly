import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildClarityConsentOptions,
  buildClaritySessionTags,
  buildClaritySmartEvents,
  CLARITY_PROJECT_ID,
  CLARITY_SCRIPT_URL,
  extractVenueSubdomainSlug,
  isExcludedClarityPath,
  resolveClarityProjectId,
  shouldEnableClarity,
} from './clarity';

describe('Microsoft Clarity privacy guard, consent, and session tagging', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the configured Clarity project ID and allows safe env override', () => {
    expect(CLARITY_PROJECT_ID).toBe('zop3wpxfrx');
    expect(CLARITY_SCRIPT_URL).toBe('https://www.clarity.ms/tag/zop3wpxfrx?ref=npm');
    expect(resolveClarityProjectId()).toBe('zop3wpxfrx');

    vi.stubEnv('NEXT_PUBLIC_CLARITY_PROJECT_ID', 'abc123xyz9');
    expect(resolveClarityProjectId()).toBe('abc123xyz9');

    vi.stubEnv('NEXT_PUBLIC_CLARITY_PROJECT_ID', 'invalid script; alert(1)');
    expect(resolveClarityProjectId()).toBe('zop3wpxfrx');
  });

  it('blocks Clarity on auth, OTP, checkout, payment, booking-pass, owner, and admin routes', () => {
    for (const path of [
      '/owner/dashboard',
      '/owner/signup',
      '/owner/login',
      '/owner/venues/123/bookings',
      '/platform-admin/overview',
      '/account/bookings',
      '/auth/callback',
      '/login',
      '/signup',
      '/booking/lookup',
      '/b/secret-token',
      '/t/greenlane/book',
      '/api/bookings',
    ]) {
      expect(isExcludedClarityPath(path)).toBe(true);
      expect(shouldEnableClarity(path)).toBe(false);
    }
  });

  it('allows Clarity on public marketing, SEO, blog, city-hub, and turf landing pages', () => {
    for (const path of [
      '/',
      '/for-owners',
      '/blog',
      '/blog/razorpay-direct-upi-settlement-indian-turf-owners',
      '/turf-booking-software/mumbai',
      '/tools/turf-pricing-calculator',
      '/t/greenlane-turf',
    ]) {
      expect(isExcludedClarityPath(path)).toBe(false);
      expect(shouldEnableClarity(path)).toBe(true);
    }

    vi.stubEnv('NEXT_PUBLIC_ANALYTICS_ENABLED', 'false');
    expect(shouldEnableClarity('/')).toBe(false);
  });

  it('extracts public venue subdomain slugs while ignoring root, preview, and reserved hosts', () => {
    expect(extractVenueSubdomainSlug('greenlane.bookturfly.in')).toBe('greenlane');
    expect(extractVenueSubdomainSlug('kickoff-arena.bookturfly.in')).toBe('kickoff-arena');
    expect(extractVenueSubdomainSlug('book.greenlaneturf.com')).toBe('book.greenlaneturf.com');
    expect(extractVenueSubdomainSlug('bookturfly.in')).toBeNull();
    expect(extractVenueSubdomainSlug('www.bookturfly.in')).toBeNull();
    expect(extractVenueSubdomainSlug('admin.bookturfly.in')).toBeNull();
    expect(extractVenueSubdomainSlug('turfly-preview.vercel.app')).toBeNull();
    expect(extractVenueSubdomainSlug('localhost:3000')).toBeNull();
  });

  it('maps cookie preferences to Clarity Consent API v2 options', () => {
    expect(buildClarityConsentOptions({ analytics: true, marketing: true })).toEqual({
      ad_Storage: 'granted',
      analytics_Storage: 'granted',
    });
    expect(buildClarityConsentOptions({ analytics: true, marketing: false })).toEqual({
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    });
    expect(buildClarityConsentOptions({ analytics: false, marketing: false })).toEqual({
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    });
  });

  it('builds non-PII session tags and smart events for AI engines, Google Maps, and turf subdomains', () => {
    expect(
      buildClaritySessionTags({
        hostname: 'greenlane.bookturfly.in',
        attribution: { utm_source: 'gemini', utm_campaign: 'weekend_cup' },
      })
    ).toEqual({
      surface: 'venue_subdomain',
      venue_subdomain: 'greenlane',
      traffic_channel: 'gemini',
      utm_source: 'gemini',
      utm_campaign: 'weekend_cup',
    });

    expect(
      buildClaritySessionTags({
        hostname: 'bookturfly.in',
        attribution: { referrer_host: 'chatgpt.com' },
      })
    ).toEqual({
      surface: 'platform',
      traffic_channel: 'chatgpt',
      referrer_host: 'chatgpt.com',
    });

    expect(
      buildClaritySmartEvents({
        hostname: 'greenlane.bookturfly.in',
        attribution: { referrer_host: 'chatgpt.com' },
      })
    ).toEqual({
      events: ['venue_subdomain_visit', 'ai_engine_visit'],
      upgradeReason: 'ai_engine_chatgpt',
    });

    expect(
      buildClaritySmartEvents({
        hostname: 'greenlane.bookturfly.in',
        attribution: { utm_source: 'google_maps', utm_medium: 'gbp' },
      })
    ).toEqual({
      events: ['venue_subdomain_visit', 'gbp_maps_visit'],
      upgradeReason: null,
    });
  });
});
