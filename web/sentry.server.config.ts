import * as Sentry from '@sentry/nextjs';
import {
  SENTRY_PII_SAFE_DATA_COLLECTION,
  readSentryConfig,
  sentryEnvFromProcess,
} from './src/lib/observability/config';
import { isOpenTelemetryRegistered } from './src/lib/observability/otel';
import { scrubSentryBreadcrumb, scrubSentryEvent } from './src/lib/observability/scrub';

const config = readSentryConfig(sentryEnvFromProcess(), 'server');
const otelEnabled = isOpenTelemetryRegistered();

if (config.enabled && config.dsn) {
  try {
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment,
      ...(config.release ? { release: config.release } : {}),
      tracesSampleRate: config.tracesSampleRate,
      dataCollection: SENTRY_PII_SAFE_DATA_COLLECTION,
      debug: config.debug,
      skipOpenTelemetrySetup: otelEnabled,
      maxBreadcrumbs: 50,
      initialScope: { tags: { 'turfly.runtime': 'server' } },
      beforeSend: (event) => scrubSentryEvent(event),
      beforeSendTransaction: (event) => scrubSentryEvent(event),
      beforeBreadcrumb: (breadcrumb) => scrubSentryBreadcrumb(breadcrumb),
    });
  } catch {
    // Telemetry must never prevent the server from serving requests.
  }
}
