export type BookTurflyDataLayerEvent =
  | 'demo_turf_created'
  | 'whatsapp_cta_clicked'
  | 'free_tool_used'
  | 'signup_started';

export interface DataLayerEventPayload {
  location?: string;
  tool_slug?: string;
  action?: string;
  turf_slug?: string;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Safely pushes conversion events to GTM `window.dataLayer` (and `gtag` if present).
 * Never include PII (phone numbers, emails, names) in event payloads.
 */
export function pushDataLayerEvent(
  event: BookTurflyDataLayerEvent,
  payload: DataLayerEventPayload = {}
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event,
      ...payload,
    });
    if (typeof window.gtag === 'function') {
      window.gtag('event', event, payload);
    }
  } catch {
    // Analytics must never interrupt user navigation or interactions.
  }
}
