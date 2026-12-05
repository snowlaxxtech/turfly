/**
 * Small helpers for hand-written domain spans.
 *
 * Route/fetch spans are emitted automatically by `@vercel/otel`; use these
 * helpers for operations that matter to the business (booking confirmation,
 * payment reconciliation, venue publishing) without attaching PII.
 */

import {
  SpanStatusCode,
  trace,
  type Attributes,
  type Span,
  type Tracer,
} from '@opentelemetry/api';
import { SERVICE_NAME } from './config';
import type { CorrelationIds } from './context';

export const TRACER_NAME = SERVICE_NAME;

export function getTracer(version?: string): Tracer {
  return trace.getTracer(TRACER_NAME, version);
}

export interface WithSpanOptions {
  attributes?: Attributes;
  version?: string;
}

/**
 * Run an operation inside an active span. With no registered provider this is
 * a no-op wrapper, so callers never need to gate on configuration.
 */
export async function withSpan<T>(
  name: string,
  operation: (span: Span) => Promise<T> | T,
  options: WithSpanOptions = {}
): Promise<T> {
  const tracer = getTracer(options.version);
  return tracer.startActiveSpan(name, { attributes: options.attributes }, async (span) => {
    try {
      return await operation(span);
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}

/** Add correlation IDs to a span when they are available. */
export function annotateSpan(span: Span | undefined, context: CorrelationIds): void {
  if (!span) return;
  for (const [key, value] of Object.entries(context)) {
    if (typeof value === 'string' && value) {
      span.setAttribute(`turfly.${key}`, value);
    }
  }
}
