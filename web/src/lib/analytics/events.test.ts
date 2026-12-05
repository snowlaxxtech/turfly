import { describe, expect, it } from 'vitest';
import {
  MAX_EVENT_BYTES,
  containsLikelyPiiValue,
  containsPiiKey,
  validateAnalyticsEvent,
} from './events';

const VENUE_ID = '11111111-1111-4111-8111-111111111111';

function validBookingConfirmed() {
  return {
    event: 'booking_confirmed',
    properties: { method: 'pay_at_venue', amount_paise: 50_000 },
    context: {
      venue_id: VENUE_ID,
      role: 'customer',
      device_type: 'mobile',
      locale: 'en-IN',
      route: '/t/demo-turf',
      source: 'organic',
      session_id: 'sess_abc12345',
    },
  };
}

describe('analytics event validation', () => {
  it('accepts a documented event with typed properties and safe context', () => {
    const result = validateAnalyticsEvent(validBookingConfirmed());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.event).toBe('booking_confirmed');
      expect(result.value.properties).toEqual({ method: 'pay_at_venue', amount_paise: 50_000 });
      expect(result.value.context?.venue_id).toBe(VENUE_ID);
    }
  });

  it('accepts the web vitals event with a sanitized route', () => {
    const result = validateAnalyticsEvent({
      event: 'web_vital_reported',
      properties: { metric: 'LCP', value: 2_150, rating: 'good', route: '/t/demo-turf' },
    });
    expect(result.ok).toBe(true);
  });

  it('rejects unknown event names', () => {
    const result = validateAnalyticsEvent({ event: 'user_signed_up', properties: {} });
    expect(result).toEqual({ ok: false, code: 'unknown_event' });
  });

  it('rejects unknown properties and unknown context keys', () => {
    expect(
      validateAnalyticsEvent({ event: 'landing_viewed', properties: { unexpected: 'x' } })
    ).toEqual({ ok: false, code: 'invalid_properties' });

    expect(
      validateAnalyticsEvent({
        event: 'landing_viewed',
        properties: {},
        context: { unexpected: 'x' },
      })
    ).toEqual({ ok: false, code: 'invalid_context' });
  });

  it('rejects invalid property types', () => {
    const result = validateAnalyticsEvent({
      event: 'booking_confirmed',
      properties: { method: 'cash', amount_paise: '500' },
    });
    expect(result).toEqual({ ok: false, code: 'invalid_properties' });
  });

  it('rejects a non-object payload', () => {
    expect(validateAnalyticsEvent(null)).toEqual({ ok: false, code: 'invalid_payload' });
    expect(validateAnalyticsEvent([])).toEqual({ ok: false, code: 'invalid_payload' });
    expect(validateAnalyticsEvent('booking_confirmed')).toEqual({
      ok: false,
      code: 'invalid_payload',
    });
  });

  it(`rejects bodies larger than ${MAX_EVENT_BYTES} bytes`, () => {
    const result = validateAnalyticsEvent({
      event: 'landing_viewed',
      properties: {},
      padding: 'x'.repeat(MAX_EVENT_BYTES + 1),
    });
    expect(result).toEqual({ ok: false, code: 'payload_too_large' });
  });

  it('rejects PII keys', () => {
    expect(
      validateAnalyticsEvent({
        event: 'landing_viewed',
        properties: { email: 'person@example.com' },
      })
    ).toEqual({ ok: false, code: 'pii_detected' });

    expect(
      validateAnalyticsEvent({
        event: 'signup_completed',
        properties: { method: 'email' },
        context: { phone: '+91 98765 43210' },
      })
    ).toEqual({ ok: false, code: 'pii_detected' });
  });

  it('rejects PII-shaped values even under allowed keys', () => {
    expect(
      validateAnalyticsEvent({
        event: 'referral_link_visited',
        properties: { referral_code: 'person@example.com' },
      })
    ).toEqual({ ok: false, code: 'pii_detected' });

    expect(
      validateAnalyticsEvent({
        event: 'landing_viewed',
        properties: {},
        context: { session_id: '9876543210' },
      })
    ).toEqual({ ok: false, code: 'pii_detected' });
  });

  it('rejects query strings in event routes', () => {
    const result = validateAnalyticsEvent({
      event: 'web_vital_reported',
      properties: { metric: 'CLS', value: 0.05, rating: 'good', route: '/t/demo?x=1' },
    });
    expect(result).toEqual({ ok: false, code: 'invalid_properties' });
  });

  it('exposes pure PII heuristics for tests and logging', () => {
    expect(containsPiiKey({ customer_phone: 'x' })).toBe(true);
    expect(containsPiiKey({ tenant_id: 'x' })).toBe(false);
    expect(containsLikelyPiiValue('person@example.com')).toBe(true);
    expect(containsLikelyPiiValue('+91 98765 43210')).toBe(true);
    expect(containsLikelyPiiValue('football-5')).toBe(false);
  });
});
