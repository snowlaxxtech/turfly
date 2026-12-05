/**
 * Pure observability configuration parsing.
 *
 * Everything here is opt-in: a missing or invalid DSN/OTLP endpoint disables
 * the relevant SDK instead of throwing. Values are read from the standard
 * environment names so hosting platforms can inject them without code changes.
 */

export const SERVICE_NAME = 'turfly-web';

/** Production keeps a small sample; local/test runs send no performance data. */
export const DEFAULT_PRODUCTION_TRACES_SAMPLE_RATE = 0.1;

export type EnvSource = Record<string, string | undefined>;
export type SentryRuntime = 'server' | 'edge' | 'client';
export type OtlpProtocol = 'http/protobuf' | 'http/json';

export interface SentryRuntimeConfig {
  enabled: boolean;
  dsn: string | null;
  environment: string;
  release: string | undefined;
  tracesSampleRate: number;
  debug: boolean;
}

/**
 * Sentry v11 replaced `sendDefaultPii` with per-category collection controls.
 * Keep request headers (scrubbed) for debugging, but do not collect bodies,
 * cookies, query strings, user identities, local variables or DB parameters.
 */
export const SENTRY_PII_SAFE_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: true, response: false },
  httpBodies: [] as Array<
    'incomingRequest' | 'outgoingRequest' | 'incomingResponse' | 'outgoingResponse'
  >,
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

export interface OtelRuntimeConfig {
  enabled: boolean;
  serviceName: string;
  serviceVersion: string | undefined;
  environment: string;
  tracesUrl: string | null;
  protocol: OtlpProtocol;
  headers: Record<string, string>;
}

const MAX_ENV_VALUE = 512;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const RELEASE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const SERVICE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
const ENVIRONMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function isTruthy(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

function read(env: EnvSource, key: string): string | undefined {
  const value = env[key];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function first(env: EnvSource, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = read(env, key);
    if (value) return value;
  }
  return undefined;
}

/**
 * Accept only a DSN shaped like `https://<public-key>@<host>/<project-id>`.
 * Invalid values disable Sentry instead of breaking startup or sending events
 * to an attacker-controlled host.
 */
export function sanitizeDsn(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_ENV_VALUE || CONTROL_CHARS.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname || !url.username) return null;
    if (url.password) return null;
    const segments = url.pathname.split('/').filter(Boolean);
    const projectId = segments.at(-1);
    if (!projectId || !/^\d+$/.test(projectId)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseSampleRate(
  value: string | undefined,
  fallback: number
): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return fallback;
  return parsed;
}

function sanitizeRelease(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!RELEASE_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeEnvironment(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!ENVIRONMENT_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

function resolveEnvironment(env: EnvSource, runtime: SentryRuntime): string {
  const configured = first(
    env,
    runtime === 'client'
      ? ['NEXT_PUBLIC_SENTRY_ENVIRONMENT', 'SENTRY_ENVIRONMENT']
      : ['SENTRY_ENVIRONMENT', 'NEXT_PUBLIC_SENTRY_ENVIRONMENT']
  );
  return (
    sanitizeEnvironment(configured) ??
    sanitizeEnvironment(read(env, 'VERCEL_ENV')) ??
    sanitizeEnvironment(read(env, 'NODE_ENV')) ??
    'development'
  );
}

function resolveRelease(env: EnvSource, runtime: SentryRuntime): string | undefined {
  return sanitizeRelease(
    first(
      env,
      runtime === 'client'
        ? [
            'NEXT_PUBLIC_SENTRY_RELEASE',
            'SENTRY_RELEASE',
            'NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA',
            'VERCEL_GIT_COMMIT_SHA',
          ]
        : ['SENTRY_RELEASE', 'VERCEL_GIT_COMMIT_SHA', 'NEXT_PUBLIC_SENTRY_RELEASE']
    )
  );
}

export function readSentryConfig(
  env: EnvSource,
  runtime: SentryRuntime = 'server'
): SentryRuntimeConfig {
  const dsn = sanitizeDsn(
    first(
      env,
      runtime === 'client'
        ? ['NEXT_PUBLIC_SENTRY_DSN', 'SENTRY_DSN']
        : ['SENTRY_DSN', 'NEXT_PUBLIC_SENTRY_DSN']
    )
  );
  const environment = resolveEnvironment(env, runtime);
  const isProduction = environment === 'production' || read(env, 'NODE_ENV') === 'production';
  const fallbackRate = isProduction ? DEFAULT_PRODUCTION_TRACES_SAMPLE_RATE : 0;
  const tracesSampleRate = parseSampleRate(
    first(
      env,
      runtime === 'client'
        ? ['NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE', 'SENTRY_TRACES_SAMPLE_RATE']
        : ['SENTRY_TRACES_SAMPLE_RATE', 'NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE']
    ),
    fallbackRate
  );

  return {
    enabled: Boolean(dsn),
    dsn,
    environment,
    release: resolveRelease(env, runtime),
    tracesSampleRate,
    debug: isTruthy(read(env, 'SENTRY_DEBUG')),
  };
}

function decodeOtlpPart(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Parse the OTel `OTEL_EXPORTER_OTLP_HEADERS` comma-separated key=value list. */
export function parseOtlpHeaders(raw: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {};
  if (!raw) return headers;
  for (const pair of raw.split(',')) {
    const separator = pair.indexOf('=');
    if (separator <= 0) continue;
    const name = decodeOtlpPart(pair.slice(0, separator).trim());
    const value = decodeOtlpPart(pair.slice(separator + 1).trim());
    if (!name || !value) continue;
    if (!HEADER_NAME_PATTERN.test(name) || name.length > 128) continue;
    if (value.length > 2048 || CONTROL_CHARS.test(value)) continue;
    headers[name] = value;
  }
  return headers;
}

function normalizeOtlpEndpoint(value: string | undefined, appendTracesPath: boolean): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_ENV_VALUE || CONTROL_CHARS.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname || url.username || url.password) return null;
    url.hash = '';
    if (appendTracesPath) {
      url.search = '';
      const path = url.pathname.replace(/\/+$/, '');
      url.pathname = /\/v1\/traces$/.test(path)
        ? path
        : `${path}/v1/traces`.replace(/\/{2,}/g, '/');
    } else {
      url.pathname = url.pathname.replace(/\/+$/, '');
    }
    const normalized = url.toString();
    return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
  } catch {
    return null;
  }
}

export function readOtelConfig(env: EnvSource): OtelRuntimeConfig {
  const environment =
    sanitizeEnvironment(read(env, 'VERCEL_ENV')) ??
    sanitizeEnvironment(read(env, 'NODE_ENV')) ??
    'development';
  const serviceNameCandidate = read(env, 'OTEL_SERVICE_NAME');
  const serviceName =
    serviceNameCandidate && SERVICE_NAME_PATTERN.test(serviceNameCandidate)
      ? serviceNameCandidate
      : SERVICE_NAME;

  const tracesEndpoint = normalizeOtlpEndpoint(read(env, 'OTEL_EXPORTER_OTLP_TRACES_ENDPOINT'), false);
  const baseEndpoint = normalizeOtlpEndpoint(read(env, 'OTEL_EXPORTER_OTLP_ENDPOINT'), true);
  const tracesUrl = tracesEndpoint ?? baseEndpoint;

  const protocolValue =
    read(env, 'OTEL_EXPORTER_OTLP_TRACES_PROTOCOL') ??
    read(env, 'OTEL_EXPORTER_OTLP_PROTOCOL') ??
    'http/protobuf';
  const protocol: OtlpProtocol = protocolValue === 'http/json' ? 'http/json' : 'http/protobuf';

  const headers = {
    ...parseOtlpHeaders(read(env, 'OTEL_EXPORTER_OTLP_HEADERS')),
    ...parseOtlpHeaders(read(env, 'OTEL_EXPORTER_OTLP_TRACES_HEADERS')),
  };

  const disabled = isTruthy(read(env, 'OTEL_SDK_DISABLED'));

  return {
    enabled: !disabled && Boolean(tracesUrl),
    serviceName,
    serviceVersion: resolveRelease(env, 'server'),
    environment,
    tracesUrl,
    protocol,
    headers,
  };
}

/**
 * Direct `process.env.X` reads keep Next.js able to inline public values in the
 * browser and edge bundles.
 */
export function sentryEnvFromProcess(): EnvSource {
  return {
    SENTRY_DSN: process.env.SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    SENTRY_ENVIRONMENT: process.env.SENTRY_ENVIRONMENT,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    SENTRY_RELEASE: process.env.SENTRY_RELEASE,
    NEXT_PUBLIC_SENTRY_RELEASE: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
    SENTRY_TRACES_SAMPLE_RATE: process.env.SENTRY_TRACES_SAMPLE_RATE,
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
    SENTRY_DEBUG: process.env.SENTRY_DEBUG,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_GIT_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA,
    NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    NODE_ENV: process.env.NODE_ENV,
  };
}

export function otelEnvFromProcess(): EnvSource {
  return {
    OTEL_SDK_DISABLED: process.env.OTEL_SDK_DISABLED,
    OTEL_SERVICE_NAME: process.env.OTEL_SERVICE_NAME,
    OTEL_EXPORTER_OTLP_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
    OTEL_EXPORTER_OTLP_HEADERS: process.env.OTEL_EXPORTER_OTLP_HEADERS,
    OTEL_EXPORTER_OTLP_TRACES_HEADERS: process.env.OTEL_EXPORTER_OTLP_TRACES_HEADERS,
    OTEL_EXPORTER_OTLP_PROTOCOL: process.env.OTEL_EXPORTER_OTLP_PROTOCOL,
    OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: process.env.OTEL_EXPORTER_OTLP_TRACES_PROTOCOL,
    SENTRY_RELEASE: process.env.SENTRY_RELEASE,
    VERCEL_GIT_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA,
    NEXT_PUBLIC_SENTRY_RELEASE: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
    VERCEL_ENV: process.env.VERCEL_ENV,
    NODE_ENV: process.env.NODE_ENV,
  };
}
