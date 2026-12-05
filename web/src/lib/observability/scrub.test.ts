import { describe, expect, it } from 'vitest';
import {
  REDACTED,
  isSensitiveKey,
  normalizeKey,
  sanitizeText,
  scrubQueryString,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from './scrub';

const BOOKING_ID = '11111111-1111-4111-8111-111111111111';
const REQUEST_ID = 'req_abc123-4567';

function eventFixture() {
  return {
    message: 'failed for jane@example.com or +91 98765 43210',
    extra: {
      password: 'hunter2',
      otp: '123456',
      phone: '+919876543210',
      email: 'jane@example.com',
      access_token: 'token-value',
      card_number: '4111 1111 1111 1111',
      aadhaar: '1234 5678 9012',
      razorpay_signature: 'signature-value',
      booking_id: BOOKING_ID,
      amount_paise: 50000,
    },
    request: {
      headers: {
        authorization: 'Bearer secret-token',
        cookie: 'sb-session=secret',
        'x-api-key': 'api-key-value',
        'x-forwarded-for': '203.0.113.10',
        'x-request-id': REQUEST_ID,
        accept: 'application/json',
      },
      cookies: { 'sb-session': 'secret' },
      query_string: `token=secret-token&page=2&booking_id=${BOOKING_ID}`,
      url: `/booking/lookup?token=secret-token&booking_id=${BOOKING_ID}`,
      data: JSON.stringify({
        email: 'jane@example.com',
        card: '4111 1111 1111 1111',
        booking_id: BOOKING_ID,
      }),
    },
    user: {
      id: 'user-1',
      email: 'jane@example.com',
      username: 'jane',
      ip_address: '203.0.113.10',
    },
    breadcrumbs: [
      {
        message: 'lookup for jane@example.com',
        data: { otp: '123456', url: '/booking/lookup?token=secret-token' },
      },
    ],
    contexts: {
      trace: { trace_id: 'abc123' },
      turfly: { request_id: REQUEST_ID },
    },
    tags: { email: 'jane@example.com', runtime: 'nodejs' },
    exception: { values: [{ type: 'Error', value: 'failed for jane@example.com' }] },
  };
}

describe('sensitive key detection', () => {
  it('normalises camelCase and header-style names', () => {
    expect(normalizeKey('x-api-key')).toBe('x_api_key');
    expect(normalizeKey('accessToken')).toBe('access_token');
    expect(isSensitiveKey('authorization')).toBe(true);
    expect(isSensitiveKey('x-razorpay-signature')).toBe(true);
    expect(isSensitiveKey('card_number')).toBe(true);
    expect(isSensitiveKey('aadhaar')).toBe(true);
    expect(isSensitiveKey('booking_id')).toBe(false);
    expect(isSensitiveKey('request_id')).toBe(false);
    expect(isSensitiveKey('runtime')).toBe(false);
  });

  it('redacts PII patterns inside free text', () => {
    const text = sanitizeText(
      'mail jane@example.com phone +91 98765 43210 token eyJhbGciOiJIUzI1NiJ9.payload.signature key sk_live_123456789012'
    );
    expect(text).not.toContain('jane@example.com');
    expect(text).not.toContain('98765');
    expect(text).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(text).not.toContain('sk_live_123456789012');
  });
});

describe('Sentry event scrubbing', () => {
  it('redacts credentials, PII, payment and KYC fields recursively', () => {
    const original = eventFixture();
    const result = scrubSentryEvent(original);

    expect(result.extra.password).toBe(REDACTED);
    expect(result.extra.otp).toBe(REDACTED);
    expect(result.extra.phone).toBe(REDACTED);
    expect(result.extra.email).toBe(REDACTED);
    expect(result.extra.access_token).toBe(REDACTED);
    expect(result.extra.card_number).toBe(REDACTED);
    expect(result.extra.aadhaar).toBe(REDACTED);
    expect(result.extra.razorpay_signature).toBe(REDACTED);
    expect(result.extra.amount_paise).toBe(50000);
    expect(result.extra.booking_id).toBe(BOOKING_ID);
  });

  it('scrubs request headers, cookies, query strings, URLs and bodies', () => {
    const result = scrubSentryEvent(eventFixture());
    const request = result.request as Record<string, any>;

    expect(request.headers.authorization).toBe(REDACTED);
    expect(request.headers.cookie).toBe(REDACTED);
    expect(request.headers['x-api-key']).toBe(REDACTED);
    expect(request.headers['x-forwarded-for']).toBe(REDACTED);
    expect(request.headers['x-request-id']).toBe(REQUEST_ID);
    expect(request.headers.accept).toBe('application/json');

    expect(request.cookies).toBe(REDACTED);
    expect(request.query_string).toContain('token=redacted');
    expect(request.query_string).toContain('page=2');
    expect(request.query_string).toContain(BOOKING_ID);
    expect(request.url).toContain('token=redacted');
    expect(request.url).not.toContain('secret-token');

    const body = JSON.parse(String(request.data)) as Record<string, unknown>;
    expect(body.email).toBe(REDACTED);
    expect(body.card).toBe(REDACTED);
    expect(body.booking_id).toBe(BOOKING_ID);
  });

  it('keeps only an opaque user id and sanitises breadcrumbs', () => {
    const result = scrubSentryEvent(eventFixture());
    expect(result.user).toEqual({ id: 'user-1' });
    expect(result.breadcrumbs?.[0]?.message).not.toContain('jane@example.com');
    const data = result.breadcrumbs?.[0]?.data as Record<string, unknown>;
    expect(data.otp).toBe(REDACTED);
    expect(String(data.url)).not.toContain('secret-token');
  });

  it('preserves correlation ids while sanitising exception text and tags', () => {
    const result = scrubSentryEvent(eventFixture());
    const contexts = result.contexts as Record<string, any>;
    expect(contexts.turfly.request_id).toBe(REQUEST_ID);
    expect(contexts.trace.trace_id).toBe('abc123');
    expect((result.tags as Record<string, unknown>).email).toBe(REDACTED);
    expect((result.tags as Record<string, unknown>).runtime).toBe('nodejs');
    expect(JSON.stringify(result.exception)).not.toContain('jane@example.com');
  });

  it('does not mutate the input event', () => {
    const original = eventFixture();
    scrubSentryEvent(original);
    expect(original.extra.password).toBe('hunter2');
    expect(original.request.headers.authorization).toBe('Bearer secret-token');
  });

  it('survives circular references and non-serialisable values', () => {
    const circular: Record<string, unknown> = { booking_id: BOOKING_ID };
    circular.self = circular;
    const result = scrubSentryEvent({ extra: { circular, fn: () => undefined } });
    expect((result.extra as Record<string, any>).circular.self).toBe('[Circular]');
  });
});

describe('breadcrumb scrubbing', () => {
  it('sanitises message and data without dropping the crumb', () => {
    const result = scrubSentryBreadcrumb({
      category: 'fetch',
      message: 'request to jane@example.com',
      data: { authorization: 'Bearer x', url: '/x?token=abc' },
    });
    expect(result.category).toBe('fetch');
    expect(result.message).not.toContain('jane@example.com');
    expect((result.data as Record<string, unknown>).authorization).toBe(REDACTED);
    expect(String((result.data as Record<string, unknown>).url)).not.toContain('token=abc');
  });
});

describe('query string scrubbing', () => {
  it('redacts sensitive keys and leaves safe parameters', () => {
    const result = scrubQueryString('token=abc&page=2&email=jane%40example.com');
    expect(result).toContain('token=redacted');
    expect(result).toContain('page=2');
    expect(result).toContain('email=redacted');
  });
});
