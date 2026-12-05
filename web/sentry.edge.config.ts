import * as Sentry from '@sentry/nextjs';
import {
  SENTRY_PII_SAFE_DATA_COLLECTION,
  readSentryConfig,
  sentryEnvFromProcess,
} from './src/lib/observability/config';
import { scrubSentryBreadcrumb, scrubSentryEvent } from './src/lib/observability/scrub';

const config = readSentryConfig(sentryEnvFromProcess(), 'edge');

if (config.enabled && config.dsn) {
  try {
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment,
      ...(config.release ? { release: config.release } : {}),
      tracesSampleRate: config.tracesSampleRate,
      dataCollection: SENTRY_PII_SAFE_DATA_COLLECTION,
      debug: config.debug,
      maxBreadcrumbs: 50,
      initialScope: { tags: { 'turfly.runtime': 'edge' } },
      beforeSend: (event) => scrubSentryEvent(event),
      beforeSendTransaction: (event) => scrubSentryEvent(event),
      beforeBreadcrumb: (breadcrumb) => scrubSentryBreadcrumb(breadcrumb),
    });
  } catch {
    // Telemetry must never prevent the edge runtime from serving requests.
  }
}
