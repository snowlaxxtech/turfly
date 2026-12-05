import { SpanStatusCode, trace } from '@opentelemetry/api';
import type { captureRequestError } from '@sentry/nextjs';
import {
  correlationFromHeaders,
  correlationFromPath,
  applyCorrelationContext,
  type RequestHeaderReader,
} from './src/lib/observability/context';

type RequestHeaders = Record<string, string | string[] | undefined>;

function readHeader(headers: RequestHeaders, name: string): string | null {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== target) continue;
    if (Array.isArray(value)) return value[0] ?? null;
    return value ?? null;
  }
  return null;
}

function headerReader(headers: RequestHeaders): RequestHeaderReader {
  return { get: (name) => readHeader(headers, name) };
}

function pathname(path: string): string {
  const withoutHash = path.split('#')[0] ?? '';
  return withoutHash.split('?')[0] ?? '';
}

function safeErrorName(error: unknown): string {
  if (error instanceof Error && /^[A-Za-z0-9._-]{1,64}$/.test(error.name)) {
    return error.name;
  }
  return 'Error';
}

/**
 * Start OpenTelemetry before Sentry so OTel owns the global tracer provider
 * when an OTLP endpoint is configured. Both imports are contained: missing or
 * invalid configuration must never block application startup.
 */
export async function register(): Promise<void> {
  const runtime = process.env.NEXT_RUNTIME;
  if (runtime !== 'nodejs' && runtime !== 'edge') return;

  try {
    const [{ initOpenTelemetry }, { otelEnvFromProcess }] = await Promise.all([
      import('./src/lib/observability/otel'),
      import('./src/lib/observability/config'),
    ]);
    initOpenTelemetry(otelEnvFromProcess());
  } catch {
    // Observability is optional.
  }

  try {
    if (runtime === 'nodejs') {
      await import('./sentry.server.config');
    } else {
      await import('./sentry.edge.config');
    }
  } catch {
    // Observability is optional.
  }
}

/**
 * Attach correlation IDs and a route name to the active span and to Sentry.
 * Only opaque IDs are accepted; error messages are deliberately not copied to
 * spans because they can contain customer data.
 */
export const onRequestError: typeof captureRequestError = async (error, request, context) => {
  try {
    const correlation = {
      ...correlationFromHeaders(headerReader(request.headers)),
      ...correlationFromPath(pathname(request.path)),
    };

    const span = trace.getActiveSpan();
    if (span) {
      if (typeof context.routePath === 'string') {
        span.setAttribute('http.route', context.routePath);
      }
      if (typeof context.routeType === 'string') {
        span.setAttribute('turfly.route_type', context.routeType);
      }
      for (const [key, value] of Object.entries(correlation)) {
        if (typeof value === 'string' && value) {
          span.setAttribute(`turfly.${key}`, value);
        }
      }
      span.setAttribute('turfly.error_name', safeErrorName(error));
      span.setStatus({ code: SpanStatusCode.ERROR });
    }

    const Sentry = await import('@sentry/nextjs');
    applyCorrelationContext(correlation, Sentry.getCurrentScope());
    Sentry.captureRequestError(error, request, context);
  } catch {
    // Never let observability failures replace the original error.
  }
};
