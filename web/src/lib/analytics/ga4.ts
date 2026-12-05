import { trackVercelEvent } from './vercel';

export type Ga4ParamValue = string | number | boolean;

type WindowWithGtag = Window & {
  gtag?: (
    command: 'event',
    eventName: string,
    params?: Record<string, Ga4ParamValue>
  ) => void;
};

export function trackGa4Event(
  eventName: string,
  params?: Record<string, Ga4ParamValue>
): void {
  if (typeof window === 'undefined') return;
  const trimmedName = eventName.trim();
  if (!trimmedName) return;

  trackVercelEvent(trimmedName, params);

  const gtag = (window as WindowWithGtag).gtag;
  if (typeof gtag !== 'function') return;
  try {
    gtag('event', trimmedName, params);
  } catch {
    // Analytics must never interrupt user actions.
  }
}
