import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildClaritySessionTags,
  CLARITY_PROJECT_ID,
  CLARITY_SCRIPT_URL,
  isExcludedClarityPath,
  shouldEnableClarity,
} from './clarity';

describe('Microsoft Clarity privacy guard and session tagging', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the configured Clarity project ID and tag URL', () => {
    expect(CLARITY_PROJECT_ID).toBe('zop3wpxfrx');
    expect(CLARITY_SCRIPT_URL).toBe('https://www.clarity.ms/tag/zop3wpxfrx?ref=bwt');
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

  it('builds non-PII session tags distinguishing AI engines, Google Maps, and turf subdomains', () => {
    expect(
      buildClaritySessionTags({
        hostname: 'greenlane.bookturfly.in',
        attribution: { utm_source: 'gemini', utm_campaign: 'weekend_cup' },
      })
    ).toEqual({
      surface: 'venue_subdomain',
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
    });
  });
});
