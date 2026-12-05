import { describe, expect, it, vi } from 'vitest';
import { validateAnalyticsEvent, type ValidatedAnalyticsEvent } from './events';
import {
  NoopAnalyticsProvider,
  PostHogAnalyticsProvider,
  analyticsProviderFromEnv,
} from './provider';

const VENUE_ID = '11111111-1111-4111-8111-111111111111';

function event(): ValidatedAnalyticsEvent {
  const result = validateAnalyticsEvent({
    event: 'booking_confirmed',
    properties: { method: 'pay_at_venue', amount_paise: 50_000 },
    context: { venue_id: VENUE_ID, role: 'customer' },
  });
  if (!result.ok) throw new Error('test event must validate');
  return result.value;
}

describe('analytics provider selection', () => {
  it('is a no-op without explicit PostHog configuration', () => {
    const provider = analyticsProviderFromEnv({});
    expect(provider).toBeInstanceOf(NoopAnalyticsProvider);
    expect(provider.enabled).toBe(false);
    expect(analyticsProviderFromEnv({ ANALYTICS_PROVIDER: 'posthog' }).enabled).toBe(false);
    expect(
      analyticsProviderFromEnv({ ANALYTICS_PROVIDER: 'posthog', POSTHOG_API_KEY: 'key' }).name
    ).toBe('posthog');
  });

  it('ignores invalid hosts instead of throwing', () => {
    const provider = analyticsProviderFromEnv({
      ANALYTICS_PROVIDER: 'posthog',
      POSTHOG_API_KEY: 'key',
      POSTHOG_HOST: 'not a url',
    });
    expect(provider).toBeInstanceOf(NoopAnalyticsProvider);
  });
});

describe('PostHog adapter', () => {
  it('sends a bounded batch with privacy flags and no PII', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    const provider = new PostHogAnalyticsProvider({
      apiKey: 'phc_test',
      host: 'https://us.i.posthog.com/',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await provider.capture(event());
    expect(result).toMatchObject({ ok: true, provider: 'posthog', status: 200 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://us.i.posthog.com/batch/');
    const body = JSON.parse(String(init.body)) as {
      api_key: string;
      batch: Array<{ event: string; properties: Record<string, unknown> }>;
    };
    expect(body.api_key).toBe('phc_test');
    expect(body.batch).toHaveLength(1);
    expect(body.batch[0].event).toBe('booking_confirmed');
    expect(body.batch[0].properties.distinct_id).toBe(VENUE_ID);
    expect(body.batch[0].properties.$process_person_profile).toBe(false);
    expect(body.batch[0].properties.$geoip_disable).toBe(true);
    expect(JSON.stringify(body)).not.toContain('person@example.com');
  });

  it('returns stable error codes without leaking provider bodies', async () => {
    const unauthorized = new PostHogAnalyticsProvider({
      apiKey: 'phc_test',
      host: 'https://us.i.posthog.com',
      fetchImpl: (async () => new Response('secret details', { status: 401 })) as typeof fetch,
    });
    expect(await unauthorized.capture(event())).toMatchObject({
      ok: false,
      errorCode: 'provider_unauthorized',
      status: 401,
    });

    const network = new PostHogAnalyticsProvider({
      apiKey: 'phc_test',
      host: 'https://us.i.posthog.com',
      fetchImpl: (async () => {
        throw new Error('network down');
      }) as typeof fetch,
    });
    expect(await network.capture(event())).toMatchObject({
      ok: false,
      errorCode: 'provider_unreachable',
    });
  });
});
