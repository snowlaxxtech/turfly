import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyGrowthCtaClick,
  isExcludedVercelPath,
  sanitizeVercelAnalyticsEvent,
  sanitizeVercelEventProperties,
  sanitizeVercelSpeedInsightsEvent,
  sanitizeVercelUrl,
  trackVercelEvent,
} from './vercel';

describe('Vercel Analytics privacy and event helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('drops private owner, admin, account, auth, and API paths while keeping owner signup', () => {
    expect(isExcludedVercelPath('/platform-admin/venues')).toBe(true);
    expect(isExcludedVercelPath('/owner')).toBe(true);
    expect(isExcludedVercelPath('/owner/dashboard')).toBe(true);
    expect(isExcludedVercelPath('/owner/venues/11111111-1111-4111-8111-111111111111/calendar')).toBe(true);
    expect(isExcludedVercelPath('/account/bookings')).toBe(true);
    expect(isExcludedVercelPath('/auth/callback')).toBe(true);
    expect(isExcludedVercelPath('/api/payments/razorpay/oauth/callback')).toBe(true);

    expect(isExcludedVercelPath('/')).toBe(false);
    expect(isExcludedVercelPath('/blog/razorpay-direct-upi-settlement-indian-turf-owners')).toBe(false);
    expect(isExcludedVercelPath('/turf-booking-software/mumbai')).toBe(false);
    expect(isExcludedVercelPath('/t/greenfield-arena')).toBe(false);
    expect(isExcludedVercelPath('/owner/signup')).toBe(false);
    expect(isExcludedVercelPath('/owner/login')).toBe(false);
  });

  it('strips sensitive query params and redacts opaque guest lookup tokens and UUIDs', () => {
    expect(
      sanitizeVercelUrl(
        'https://bookturfly.in/booking/lookup?token=opaque_secret_123&email=player@example.com&utm_source=google#details'
      )
    ).toBe('https://bookturfly.in/booking/lookup?utm_source=google');

    expect(
      sanitizeVercelUrl('https://bookturfly.in/booking/bk_tok_987654321?phone=9876543210')
    ).toBe('https://bookturfly.in/booking/[redacted]');

    expect(
      sanitizeVercelUrl('https://bookturfly.in/b/secretGuestToken123456')
    ).toBe('https://bookturfly.in/b/[redacted]');

    expect(
      sanitizeVercelUrl(
        'https://bookturfly.in/t/arena/11111111-1111-4111-8111-111111111111?utm_medium=cpc&razorpay_payment_id=pay_123&city=mumbai'
      )
    ).toBe('https://bookturfly.in/t/arena/[redacted]?utm_medium=cpc&city=mumbai');

    expect(
      sanitizeVercelUrl('https://bookturfly.in/owner/venues/abc/payments?code=oauth_code&state=xyz')
    ).toBeNull();
  });

  it('keeps clean SEO/Discover URLs and attribution params intact in beforeSend', () => {
    const clean = sanitizeVercelAnalyticsEvent({
      type: 'pageview',
      url: 'https://bookturfly.in/blog?category=Revenue+%26+Pricing&utm_source=discover&utm_campaign=q4',
    });
    expect(clean).toEqual({
      type: 'pageview',
      url: 'https://bookturfly.in/blog?category=Revenue+%26+Pricing&utm_source=discover&utm_campaign=q4',
    });

    const blocked = sanitizeVercelAnalyticsEvent({
      type: 'pageview',
      url: 'https://bookturfly.in/platform-admin/audit',
    });
    expect(blocked).toBeNull();
  });

  it('sanitizes Speed Insights payloads and drops excluded routes', () => {
    expect(
      sanitizeVercelSpeedInsightsEvent({
        type: 'vital',
        url: 'https://bookturfly.in/turf-booking-software/bengaluru?token=secret&utm_source=organic',
        route: '/turf-booking-software/[city]',
      })
    ).toEqual({
      type: 'vital',
      url: 'https://bookturfly.in/turf-booking-software/bengaluru?utm_source=organic',
      route: '/turf-booking-software/[city]',
    });

    expect(
      sanitizeVercelSpeedInsightsEvent({
        type: 'vital',
        url: 'https://bookturfly.in/owner/dashboard',
        route: '/owner/dashboard',
      })
    ).toBeNull();
  });

  it('respects NEXT_PUBLIC_ANALYTICS_ENABLED=false opt-out', () => {
    vi.stubEnv('NEXT_PUBLIC_ANALYTICS_ENABLED', 'false');
    expect(
      sanitizeVercelAnalyticsEvent({
        type: 'pageview',
        url: 'https://bookturfly.in/',
      })
    ).toBeNull();
  });

  it('strips PII keys and values from custom event properties and enforces bounds', () => {
    const props = sanitizeVercelEventProperties({
      method: 'upi',
      amount_inr: 1200,
      email: 'owner@example.com',
      phone: '+919876543210',
      note_value: 'contact@turf.in',
      valid_flag: true,
      long_text: 'a'.repeat(300),
    });

    expect(props).toEqual({
      method: 'upi',
      amount_inr: 1200,
      valid_flag: true,
      long_text: 'a'.repeat(255),
    });
  });

  it('forwards safe custom events via trackVercelEvent and skips excluded pages', () => {
    const spy = vi.fn();
    vi.stubGlobal('window', { location: { pathname: '/t/skyline-turf' } });

    expect(
      trackVercelEvent('booking_confirmed', { method: 'upi', amount_inr: 1500, email: 'bad@x.com' }, spy)
    ).toBe(true);
    expect(spy).toHaveBeenCalledWith('booking_confirmed', { method: 'upi', amount_inr: 1500 });

    spy.mockClear();
    vi.stubGlobal('window', { location: { pathname: '/owner/dashboard' } });
    expect(trackVercelEvent('booking_confirmed', { method: 'upi' }, spy)).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it('classifies high-intent SEO, city-hub, blog-share, and signup CTA clicks cleanly', () => {
    expect(
      classifyGrowthCtaClick({
        href: '/owner/signup?city=mumbai',
        currentPathname: '/turf-booking-software/mumbai',
      })
    ).toEqual({
      name: 'owner_signup_cta_clicked',
      properties: { from_route: '/turf-booking-software/mumbai', city: 'mumbai' },
    });

    expect(
      classifyGrowthCtaClick({
        href: 'https://wa.me/?text=Great+guide',
        currentPathname: '/blog/razorpay-direct-upi-settlement-indian-turf-owners',
      })
    ).toEqual({
      name: 'blog_share_clicked',
      properties: {
        channel: 'whatsapp',
        from_route: '/blog/razorpay-direct-upi-settlement-indian-turf-owners',
      },
    });

    expect(
      classifyGrowthCtaClick({
        href: 'https://wa.me/919225133102?text=Hi',
        currentPathname: '/for-owners',
      })
    ).toEqual({
      name: 'whatsapp_cta_clicked',
      properties: { from_route: '/for-owners' },
    });

    expect(
      classifyGrowthCtaClick({
        href: '/tools/turf-pricing-calculator',
        currentPathname: '/',
      })
    ).toEqual({
      name: 'free_tool_clicked',
      properties: { tool: 'turf-pricing-calculator', from_route: '/' },
    });

    expect(
      classifyGrowthCtaClick({
        href: '/turf-booking-software/pune',
        currentPathname: '/blog/zero-commission-direct-bookings-indian-turfs',
      })
    ).toEqual({
      name: 'city_hub_clicked',
      properties: {
        city: 'pune',
        from_route: '/blog/zero-commission-direct-bookings-indian-turfs',
      },
    });

    expect(
      classifyGrowthCtaClick({
        href: '/owner/signup',
        currentPathname: '/platform-admin/venues',
      })
    ).toBeNull();
  });
});
