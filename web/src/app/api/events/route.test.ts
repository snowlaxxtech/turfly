import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';
import { CONSENT_COOKIE, createConsent, serializeConsent } from '@/lib/consent/types';

const previousEnv = {
  ANALYTICS_PROVIDER: process.env.ANALYTICS_PROVIDER,
  POSTHOG_API_KEY: process.env.POSTHOG_API_KEY,
};

beforeAll(() => {
  delete process.env.ANALYTICS_PROVIDER;
  delete process.env.POSTHOG_API_KEY;
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterAll(() => {
  if (previousEnv.ANALYTICS_PROVIDER === undefined) delete process.env.ANALYTICS_PROVIDER;
  else process.env.ANALYTICS_PROVIDER = previousEnv.ANALYTICS_PROVIDER;
  if (previousEnv.POSTHOG_API_KEY === undefined) delete process.env.POSTHOG_API_KEY;
  else process.env.POSTHOG_API_KEY = previousEnv.POSTHOG_API_KEY;
  vi.restoreAllMocks();
});

const VALID_EVENT = {
  event: 'booking_confirmed',
  properties: { method: 'pay_at_venue', amount_paise: 50_000 },
  context: { venue_id: '11111111-1111-4111-8111-111111111111', route: '/t/demo-turf' },
};

function post(body: unknown, contentType = 'application/json') {
  return POST(
    new Request('http://localhost/api/events', {
      method: 'POST',
      headers: {
        'content-type': contentType,
        'x-request-id': 'req_test_12345',
        'x-forwarded-for': '203.0.113.10',
        cookie: `${CONSENT_COOKIE}=${serializeConsent(createConsent(true, false))}`,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );
}

describe('POST /api/events', () => {
  it('accepts a valid event with 204 and no-store headers', async () => {
    const response = await post(VALID_EVENT);
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toBe('req_test_12345');
    expect(await response.text()).toBe('');
  });

  it('accepts an empty keepalive body without recording an event', async () => {
    const response = await post('');
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('drops consent-denied events with 204', async () => {
    const response = await post({
      ...VALID_EVENT,
      context: { ...VALID_EVENT.context, consent: 'denied' },
    });
    expect(response.status).toBe(204);
  });

  it('rejects PII with a generic error and request id', async () => {
    const response = await post({
      event: 'landing_viewed',
      properties: { email: 'person@example.com' },
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      data: null;
      error: { code: string; request_id: string };
    };
    expect(body.data).toBeNull();
    expect(body.error).toEqual({ code: 'pii_detected', request_id: 'req_test_12345' });
    expect(JSON.stringify(body)).not.toContain('person@example.com');
  });

  it('rejects unsupported media types, invalid JSON and oversized bodies', async () => {
    const unsupported = await post(VALID_EVENT, 'text/plain');
    expect(unsupported.status).toBe(415);

    const invalidJson = await post('{not-json');
    expect(invalidJson.status).toBe(400);
    expect(((await invalidJson.json()) as { error: { code: string } }).error.code).toBe(
      'invalid_json'
    );

    const oversized = await post('x'.repeat(9_000));
    expect(oversized.status).toBe(413);
    expect(((await oversized.json()) as { error: { code: string } }).error.code).toBe(
      'payload_too_large'
    );
  });

  it('rejects unsupported methods without caching', async () => {
    const response = await GET(new Request('http://localhost/api/events'));
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});
