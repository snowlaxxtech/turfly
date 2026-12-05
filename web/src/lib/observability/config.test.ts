import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PRODUCTION_TRACES_SAMPLE_RATE,
  SENTRY_PII_SAFE_DATA_COLLECTION,
  parseOtlpHeaders,
  parseSampleRate,
  readOtelConfig,
  readSentryConfig,
  sanitizeDsn,
} from './config';

const DSN = 'https://public-key@o123.ingest.sentry.io/456';

describe('Sentry config parsing', () => {
  it('disables Sentry when the DSN is missing or invalid', () => {
    expect(readSentryConfig({}, 'server')).toMatchObject({ enabled: false, dsn: null });
    expect(readSentryConfig({ SENTRY_DSN: 'not-a-url' }, 'server').enabled).toBe(false);
    expect(readSentryConfig({ SENTRY_DSN: 'https://example.com/no-project' }, 'server').enabled).toBe(false);
    expect(readSentryConfig({ SENTRY_DSN: 'https://key:secret@example.com/1' }, 'server').enabled).toBe(false);
    expect(sanitizeDsn('ftp://key@example.com/1')).toBeNull();
  });

  it('accepts a standard DSN and resolves environment/release', () => {
    const config = readSentryConfig(
      {
        SENTRY_DSN: DSN,
        SENTRY_ENVIRONMENT: 'preview',
        SENTRY_RELEASE: 'abc123def',
        NODE_ENV: 'production',
      },
      'server'
    );
    expect(config).toMatchObject({
      enabled: true,
      environment: 'preview',
      release: 'abc123def',
      tracesSampleRate: DEFAULT_PRODUCTION_TRACES_SAMPLE_RATE,
    });
    expect(config.dsn).toContain('@o123.ingest.sentry.io/456');
  });

  it('prefers the public DSN in the browser and falls back safely', () => {
    const config = readSentryConfig(
      {
        SENTRY_DSN: DSN,
        NEXT_PUBLIC_SENTRY_DSN: 'https://browser-key@o123.ingest.sentry.io/789',
        NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA: 'commit-sha',
      },
      'client'
    );
    expect(config.dsn).toContain('browser-key');
    expect(config.release).toBe('commit-sha');
  });

  it('parses sample rates and ignores invalid values', () => {
    expect(parseSampleRate('0.25', 0.1)).toBe(0.25);
    expect(parseSampleRate('0', 0.1)).toBe(0);
    expect(parseSampleRate('1', 0.1)).toBe(1);
    expect(parseSampleRate('2', 0.1)).toBe(0.1);
    expect(parseSampleRate('nope', 0.1)).toBe(0.1);
    expect(parseSampleRate(undefined, 0.1)).toBe(0.1);
  });

  it('defaults to no sampling outside production and accepts env overrides', () => {
    expect(readSentryConfig({ SENTRY_DSN: DSN, NODE_ENV: 'development' }, 'server').tracesSampleRate).toBe(0);
    expect(
      readSentryConfig({ SENTRY_DSN: DSN, SENTRY_TRACES_SAMPLE_RATE: '0.05' }, 'server').tracesSampleRate
    ).toBe(0.05);
    expect(readSentryConfig({ SENTRY_DSN: DSN, SENTRY_DEBUG: 'true' }, 'server').debug).toBe(true);
  });

  it('rejects invalid environment labels instead of sending them', () => {
    expect(
      readSentryConfig(
        { SENTRY_DSN: DSN, SENTRY_ENVIRONMENT: 'bad environment/name', NODE_ENV: 'production' },
        'server'
      ).environment
    ).toBe('production');
  });

  it('disables PII-rich Sentry collection categories', () => {
    expect(SENTRY_PII_SAFE_DATA_COLLECTION.userInfo).toBe(false);
    expect(SENTRY_PII_SAFE_DATA_COLLECTION.cookies).toBe(false);
    expect(SENTRY_PII_SAFE_DATA_COLLECTION.httpBodies).toEqual([]);
    expect(SENTRY_PII_SAFE_DATA_COLLECTION.urlQueryParams).toBe(false);
    expect(SENTRY_PII_SAFE_DATA_COLLECTION.stackFrameVariables).toBe(false);
  });
});

describe('OTel config parsing', () => {
  it('stays disabled without an endpoint', () => {
    const config = readOtelConfig({});
    expect(config.enabled).toBe(false);
    expect(config.tracesUrl).toBeNull();
    expect(config.serviceName).toBe('turfly-web');
  });

  it('honours the kill switch and rejects invalid endpoints', () => {
    expect(
      readOtelConfig({
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://otlp.example.com',
        OTEL_SDK_DISABLED: 'true',
      }).enabled
    ).toBe(false);
    expect(readOtelConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'not a url' }).enabled).toBe(false);
    expect(readOtelConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'ftp://otlp.example.com' }).enabled).toBe(false);
  });

  it('appends the traces path to the base endpoint', () => {
    const config = readOtelConfig({
      OTEL_EXPORTER_OTLP_ENDPOINT: 'https://otlp.example.com/collector/',
      OTEL_SERVICE_NAME: 'turfly-preview',
      SENTRY_RELEASE: 'release-1',
    });
    expect(config.enabled).toBe(true);
    expect(config.tracesUrl).toBe('https://otlp.example.com/collector/v1/traces');
    expect(config.serviceName).toBe('turfly-preview');
    expect(config.serviceVersion).toBe('release-1');
    expect(
      readOtelConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'https://otlp.example.com/v1/traces' }).tracesUrl
    ).toBe('https://otlp.example.com/v1/traces');
  });

  it('uses a traces-specific endpoint as-is and parses headers', () => {
    const config = readOtelConfig({
      OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: 'https://otlp.example.com/v1/traces',
      OTEL_EXPORTER_OTLP_HEADERS: 'authorization=Bearer%20token,x-scope=prod',
      OTEL_EXPORTER_OTLP_TRACES_HEADERS: 'x-scope=traces',
      OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
    });
    expect(config.tracesUrl).toBe('https://otlp.example.com/v1/traces');
    expect(config.protocol).toBe('http/json');
    expect(config.headers).toEqual({ authorization: 'Bearer token', 'x-scope': 'traces' });
  });

  it('drops malformed or control-character headers', () => {
    expect(parseOtlpHeaders('valid=1,bad,=novalue,empty=,bad key=1')).toEqual({ valid: '1' });
    expect(parseOtlpHeaders('x-test=line%0Abreak')).toEqual({});
  });
});
