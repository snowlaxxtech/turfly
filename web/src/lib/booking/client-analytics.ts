import { trackVercelEvent } from '@/lib/analytics/vercel';

type BookingAnalyticsEvent =
  | { event: 'slot_viewed'; properties: { slots?: number } }
  | { event: 'slot_selected'; properties: { duration_minutes: number } }
  | { event: 'checkout_started'; properties: { method: 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'online' | 'other' } }
  | { event: 'payment_succeeded'; properties: { method: 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'online' | 'other'; amount_paise: number } }
  | { event: 'payment_failed'; properties: { method: 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'online' | 'other'; reason_code: string } }
  | { event: 'booking_confirmed'; properties: { method: 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'online' | 'other'; amount_paise: number } }
  | { event: 'slot_conflict_shown'; properties: { reason_code: string } }
  | { event: 'details_submitted'; properties: { has_email?: boolean } }
  | { event: 'booking_abandoned'; properties: { stage?: 'court' | 'time' | 'details' | 'pay' } }
  | { event: 'hold_expired'; properties: Record<string, never> }
  | { event: 'otp_requested'; properties: { channel: 'sms' | 'whatsapp' | 'email' | 'truecaller' } }
  | { event: 'otp_verified'; properties: { channel: 'sms' | 'whatsapp' | 'email' | 'truecaller' } };

export type BookingAnalyticsInput = BookingAnalyticsEvent;

function sanitizedRoute(): string {
  const pathname = window.location.pathname || '/';
  return /^\/[A-Za-z0-9._~\-/:]*$/.test(pathname) && !pathname.includes('//') && !pathname.includes('..')
    ? pathname
    : '/';
}

export function trackBookingEvent(input: BookingAnalyticsInput): void {
  if (typeof window === 'undefined') return;
  const route = sanitizedRoute();
  const payload = {
    event: input.event,
    properties: input.properties,
    context: { route },
  };
  void fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
    keepalive: true,
  }).catch(() => undefined);

  const vercelProps: Record<string, unknown> = { route };
  for (const [key, value] of Object.entries(input.properties)) {
    if (key === 'amount_paise' && typeof value === 'number') {
      vercelProps.amount_inr = Math.round(value / 100);
    } else {
      vercelProps[key] = value;
    }
  }
  trackVercelEvent(input.event, vercelProps);
}
