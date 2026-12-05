/**
 * Provider-agnostic analytics boundary.
 *
 * The default is a no-op. PostHog is optional and is enabled only when
 * ANALYTICS_PROVIDER=posthog plus server credentials are present. The adapter
 * uses the PostHog HTTP batch API, so no npm package is required.
 *
 * Server-only: never import this module from a client component.
 */
import type { AnalyticsContext, ValidatedAnalyticsEvent } from './events';

export interface AnalyticsCaptureResult {
  ok: boolean;
  provider: string;
  status?: number;
  /** Stable machine-readable code; never contains provider response bodies. */
  errorCode?: string;
}

export interface AnalyticsProvider {
  readonly name: string;
  readonly enabled: boolean;
  capture(event: ValidatedAnalyticsEvent): Promise<AnalyticsCaptureResult>;
}

export class NoopAnalyticsProvider implements AnalyticsProvider {
  readonly name = 'noop';
  readonly enabled = false;

  async capture(_event: ValidatedAnalyticsEvent): Promise<AnalyticsCaptureResult> {
    return { ok: true, provider: this.name };
  }
}

export interface PostHogProviderConfig {
  apiKey: string;
  host: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function distinctIdFor(context?: AnalyticsContext): string {
  // Prefer opaque business/venue identifiers over any person identifier.
  return context?.venue_id ?? context?.tenant_id ?? context?.session_id ?? 'turfly_server';
}

export class PostHogAnalyticsProvider implements AnalyticsProvider {
  readonly name = 'posthog';
  readonly enabled = true;
  private readonly apiKey: string;
  private readonly host: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: PostHogProviderConfig) {
    this.apiKey = config.apiKey;
    this.host = config.host.replace(/\/+$/, '');
    this.timeoutMs = Math.max(250, Math.min(config.timeoutMs ?? 2_000, 5_000));
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async capture(event: ValidatedAnalyticsEvent): Promise<AnalyticsCaptureResult> {
    if (!this.apiKey) return { ok: false, provider: this.name, errorCode: 'not_configured' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const distinctId = distinctIdFor(event.context);

    try {
      const response = await this.fetchImpl(`${this.host}/batch/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          api_key: this.apiKey,
          batch: [
            {
              event: event.event,
              distinct_id: distinctId,
              timestamp: new Date().toISOString(),
              properties: {
                ...event.context,
                ...event.properties,
                distinct_id: distinctId,
                $lib: 'turfly-web',
                $process_person_profile: false,
                $geoip_disable: true,
              },
            },
          ],
        }),
      });

      // Drain the body so the connection can be reused without logging it.
      await response.text().catch(() => '');

      if (response.ok) return { ok: true, provider: this.name, status: response.status };
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          provider: this.name,
          status: response.status,
          errorCode: 'provider_unauthorized',
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          provider: this.name,
          status: response.status,
          errorCode: 'provider_rate_limited',
        };
      }
      return {
        ok: false,
        provider: this.name,
        status: response.status,
        errorCode: 'provider_error',
      };
    } catch {
      return {
        ok: false,
        provider: this.name,
        errorCode: controller.signal.aborted ? 'provider_timeout' : 'provider_unreachable',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export interface AnalyticsEnv {
  ANALYTICS_PROVIDER?: string;
  POSTHOG_API_KEY?: string;
  POSTHOG_HOST?: string;
}

/** Resolve the configured provider. Missing/invalid configuration is a no-op. */
export function analyticsProviderFromEnv(
  env: AnalyticsEnv = process.env as AnalyticsEnv
): AnalyticsProvider {
  if ((env.ANALYTICS_PROVIDER ?? '').toLowerCase() !== 'posthog') {
    return new NoopAnalyticsProvider();
  }
  if (!env.POSTHOG_API_KEY) return new NoopAnalyticsProvider();

  const host = env.POSTHOG_HOST?.trim() || 'https://us.i.posthog.com';
  try {
    const parsed = new URL(host);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return new NoopAnalyticsProvider();
    }
  } catch {
    return new NoopAnalyticsProvider();
  }

  return new PostHogAnalyticsProvider({ apiKey: env.POSTHOG_API_KEY, host });
}
