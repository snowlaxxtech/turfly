import { describe, expect, it, vi } from 'vitest';
import {
  buildWebVitalPayload,
  initWebVitalsReporting,
  isExcludedRoute,
  isWebVitalsReportingEnabled,
  normalizeWebVitalValue,
  rateWebVital,
  reportWebVital,
  sanitizeRoute,
} from './web-vitals';

describe('web vitals route privacy', () => {
  it('disables owner/admin/finance/OTP/payment/account routes', () => {
    for (const route of [
      '/owner',
      '/owner/venues/1/calendar',
      '/platform-admin/overview',
      '/admin/payments',
      '/tenant-admin',
      '/staff/scan',
      '/account/bookings',
      '/finance',
      '/auth/otp',
      '/login',
      '/signup',
      '/booking/lookup',
      '/t/demo-turf/book',
      '/t/demo-turf/payment',
      '/api/events',
    ]) {
      expect(isExcludedRoute(route)).toBe(true);
    }
  });

  it('allows public marketing, venue and policy routes', () => {
    for (const route of ['/', '/explore', '/t/demo-turf', '/venues/demo', '/sports/football-5', '/how-it-works']) {
      expect(isExcludedRoute(route)).toBe(false);
    }
  });

  it('strips queries, IDs, emails and long segments from the reported path', () => {
    expect(sanitizeRoute('/explore?utm_source=instagram')).toBe('/explore');
    expect(sanitizeRoute('/t/Demo-Turf?x=1')).toBe('/t/:slug');
    expect(sanitizeRoute('/sports/football-5')).toBe('/sports/football-5');
    expect(sanitizeRoute('/some/user@example.com')).toBe('/some/:id');
    expect(sanitizeRoute('/orders/12345')).toBe('/orders/:id');
    expect(sanitizeRoute(`/${'a'.repeat(200)}`)).toBe('/:id');
    expect(sanitizeRoute(`/${Array(8).fill('z'.repeat(20)).join('/')}`)).toBeNull();
  });

  it('supports explicit opt-out and route exclusions', () => {
    expect(isWebVitalsReportingEnabled('/explore', true)).toBe(true);
    expect(isWebVitalsReportingEnabled('/owner', true)).toBe(false);
    expect(isWebVitalsReportingEnabled('/explore', false)).toBe(false);
  });
});

describe('web vitals payloads', () => {
  it('uses Web Vitals thresholds', () => {
    expect(rateWebVital('LCP', 2_500)).toBe('good');
    expect(rateWebVital('LCP', 3_000)).toBe('needs-improvement');
    expect(rateWebVital('LCP', 4_001)).toBe('poor');
    expect(rateWebVital('CLS', 0.05)).toBe('good');
    expect(rateWebVital('INP', 501)).toBe('poor');
  });

  it('normalises and bounds metric values', () => {
    expect(normalizeWebVitalValue('CLS', 0.1234)).toBe(0.123);
    expect(normalizeWebVitalValue('LCP', 2_500.6)).toBe(2_501);
    expect(normalizeWebVitalValue('LCP', -1)).toBeNull();
    expect(normalizeWebVitalValue('LCP', 120_001)).toBeNull();
    expect(normalizeWebVitalValue('LCP', Number.NaN)).toBeNull();
  });

  it('posts only metric name, value, rating and sanitized route', () => {
    expect(buildWebVitalPayload({ name: 'LCP', value: 2_500.4 }, '/t/demo-turf')).toEqual({
      event: 'web_vital_reported',
      properties: {
        metric: 'LCP',
        value: 2_500,
        rating: 'good',
        route: '/t/:slug',
      },
    });
  });

  it('never builds a payload for excluded or overlong routes', () => {
    expect(buildWebVitalPayload({ name: 'LCP', value: 1_000 }, '/owner/venues/1')).toBeNull();
    expect(
      buildWebVitalPayload({ name: 'LCP', value: 1_000 }, `/${Array(8).fill('z'.repeat(20)).join('/')}`)
    ).toBeNull();
  });

  it('sends same-origin credentials so the consent cookie is visible', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));
    const payload = buildWebVitalPayload({ name: 'INP', value: 180 }, '/explore');
    const ok = await reportWebVital(payload, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/events');
    expect(init.credentials).toBe('same-origin');
    expect(init.keepalive).toBe(true);
    expect(init.referrerPolicy).toBe('no-referrer');
    expect(JSON.parse(String(init.body))).toEqual(payload);
  });

  it('does not send a null payload', async () => {
    const fetchImpl = vi.fn();
    expect(await reportWebVital(null, { fetchImpl: fetchImpl as unknown as typeof fetch })).toBe(
      false
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('is a safe no-op outside the browser', () => {
    expect(typeof initWebVitalsReporting({ pathname: '/explore' })).toBe('function');
  });
});
