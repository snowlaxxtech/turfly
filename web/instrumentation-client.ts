import {
  SENTRY_PII_SAFE_DATA_COLLECTION,
  readSentryConfig,
  sentryEnvFromProcess,
} from './src/lib/observability/config';
import { scrubSentryBreadcrumb, scrubSentryEvent } from './src/lib/observability/scrub';
import {
  CONSENT_COOKIE,
  CONSENT_EVENT,
  parseConsent,
} from './src/lib/consent/types';

const config = readSentryConfig(sentryEnvFromProcess(), 'client');
const dsn = config.dsn;

let initialized = false;
let sentryModule: typeof import('@sentry/nextjs') | null = null;

function analyticsConsentGranted(): boolean {
  if (typeof document === 'undefined') return false;
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  return Boolean(match && parseConsent(match.slice(CONSENT_COOKIE.length + 1))?.analytics);
}

function initSentry(): void {
  if (initialized || !config.enabled || !dsn || !analyticsConsentGranted()) return;
  initialized = true;
  void import('@sentry/nextjs')
    .then((Sentry) => {
      sentryModule = Sentry;
      try {
        Sentry.init({
          dsn,
          environment: config.environment,
          ...(config.release ? { release: config.release } : {}),
          tracesSampleRate: config.tracesSampleRate,
          dataCollection: SENTRY_PII_SAFE_DATA_COLLECTION,
          debug: config.debug,
          maxBreadcrumbs: 50,
          initialScope: { tags: { 'turfly.runtime': 'browser' } },
          beforeSend: (event) => scrubSentryEvent(event),
          beforeSendTransaction: (event) => scrubSentryEvent(event),
          beforeBreadcrumb: (breadcrumb) => scrubSentryBreadcrumb(breadcrumb),
        });
      } catch {
        // Telemetry must never prevent the browser app from hydrating.
      }
    })
    .catch(() => undefined);
}

if (typeof window !== 'undefined') {
  initSentry();
  window.addEventListener(CONSENT_EVENT, () => {
    if (analyticsConsentGranted()) {
      initSentry();
    } else if (sentryModule) {
      void sentryModule.close(2000);
      sentryModule = null;
      initialized = false;
    }
  });
}
