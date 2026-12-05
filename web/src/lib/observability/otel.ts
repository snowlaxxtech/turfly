/**
 * OpenTelemetry bootstrap.
 *
 * Registration is skipped entirely when no OTLP endpoint is configured, so a
 * deployment without a collector keeps Next.js's default no-op tracer. The
 * standard OTEL_EXPORTER_OTLP_* variables are parsed here (and handed to the
 * exporter) so the raw environment is never logged.
 */

import {
  OTLPHttpJsonTraceExporter,
  OTLPHttpProtoTraceExporter,
  registerOTel,
} from '@vercel/otel';
import { readOtelConfig, type EnvSource } from './config';

let registered = false;

export function isOpenTelemetryEnabled(env: EnvSource): boolean {
  return readOtelConfig(env).enabled;
}

/** True only after the SDK actually registered a tracer provider. */
export function isOpenTelemetryRegistered(): boolean {
  return registered;
}

/**
 * Returns true when the SDK registered. Any failure is contained: telemetry
 * must never prevent the application from starting.
 */
export function initOpenTelemetry(env: EnvSource): boolean {
  if (registered) return true;

  const config = readOtelConfig(env);
  if (!config.enabled || !config.tracesUrl) return false;

  try {
    const exporter =
      config.protocol === 'http/json'
        ? new OTLPHttpJsonTraceExporter({
            url: config.tracesUrl,
            headers: config.headers,
          })
        : new OTLPHttpProtoTraceExporter({
            url: config.tracesUrl,
            headers: config.headers,
          });

    registerOTel({
      serviceName: config.serviceName,
      attributes: {
        ...(config.serviceVersion ? { 'service.version': config.serviceVersion } : {}),
        'deployment.environment.name': config.environment,
      },
      // The middleware guarantees this header shape and bounds its length.
      attributesFromHeaders: { 'turfly.request_id': 'x-request-id' },
      traceExporter: exporter,
      // Keep the flush deadline below typical serverless function limits.
      flushTimeoutMillis: 3_000,
    });
    registered = true;
    return true;
  } catch {
    return false;
  }
}

export function resetOpenTelemetryForTests(): void {
  registered = false;
}
