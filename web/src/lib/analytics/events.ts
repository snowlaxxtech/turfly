/**
 * First-party analytics event catalogue and strict validation.
 *
 * Naming: object_action in snake_case. Every event is allow-listed here.
 * Properties are flat, typed and bounded. Raw PII never belongs in an event.
 *
 * This module is safe to import from server routes and tests. Client code may
 * import the types, but should not need the Zod schemas at runtime.
 */
import { z } from 'zod';
import {
  containsLikelyPiiValue,
  containsPiiKey,
  isPlainObject,
} from './pii';

export const MAX_EVENT_BYTES = 8 * 1024;
export const MAX_PROPERTY_KEYS = 20;
export const MAX_CONTEXT_KEYS = 20;

export const ONBOARDING_STEPS = [
  'account',
  'business',
  'venue',
  'resources',
  'hours',
  'pricing',
  'website',
  'publish',
  'review',
] as const;

export const ANALYTICS_EVENT_NAMES = [
  // Acquisition (BookTurfly site)
  'landing_viewed',
  'cta_clicked',
  'pricing_viewed',
  'demo_requested',
  'whatsapp_clicked',
  'signup_started',
  'signup_completed',
  'referral_link_visited',
  // Onboarding
  'onboarding_step_viewed',
  'onboarding_step_completed',
  'otp_requested',
  'otp_verified',
  'slug_checked',
  'slug_reserved',
  'resource_created',
  'pricing_rule_created',
  'website_previewed',
  'venue_published',
  'onboarding_abandoned',
  // Owner activation
  'first_calendar_view',
  'first_manual_booking_created',
  'first_online_booking_received',
  'first_review_request_opened',
  'staff_invited',
  'qr_scan_succeeded',
  'daily_closing_completed',
  'activation_achieved',
  // Booking (player)
  'venue_site_viewed',
  'book_cta_clicked',
  'sport_selected',
  'slot_viewed',
  'slot_selected',
  'hold_created',
  'hold_expired',
  'checkout_started',
  'payment_succeeded',
  'payment_failed',
  'booking_confirmed',
  'slot_conflict_shown',
  'details_submitted',
  'booking_abandoned',
  'booking_cancelled',
  'booking_rescheduled',
  // Payments (server)
  'provider_kyc_started',
  'provider_active',
  'payment_webhook_processed',
  'refund_initiated',
  'settlement_received',
  // Notifications
  'notification_created',
  'notification_delivered_in_app',
  'notification_opened',
  'email_sent',
  'email_bounced',
  'email_opened',
  'preference_changed',
  // Review requests
  'review_request_eligible',
  'review_wa_link_opened',
  'review_request_skipped',
  'review_opt_out',
  // Website editor
  'website_section_toggled',
  'theme_changed',
  'website_published',
  'website_version_restored',
  // Retention / engagement
  'weekly_active_venue',
  'report_viewed',
  'export_requested',
  'feature_used',
  // Support / quality
  'error_boundary_shown',
  'offline_banner_shown',
  'feedback_submitted',
  'nps_submitted',
  // Growth loops
  'powered_by_clicked',
  'referral_created',
  'referral_converted',
  'free_tool_used',
  'review_qr_poster_downloaded',
  // Performance / RUM
  'web_vital_reported',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

const eventNameSchema = z.enum(ANALYTICS_EVENT_NAMES);

const slugSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, 'expected a lowercase slug');

const codeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'expected an opaque code');

const reasonCodeSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9_]*$/, 'expected a lowercase reason code');

const eventTypeSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9._-]*$/, 'expected a lowercase event type');

const sportSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'expected a lowercase sport slug');

const providerSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, 'expected a lowercase provider name');

const utmSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9][a-z0-9._~-]*$/, 'expected a normalised attribution value');

const routeSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^\/[A-Za-z0-9._~\-/:]*$/, 'expected a sanitized path')
  .refine((value) => !value.includes('//') && !value.includes('..'), 'unsafe path');

const amountPaiseSchema = z.number().int().min(0).max(100_000_000);
const countSchema = z.number().int().min(0).max(100_000);
const durationSchema = z.number().int().min(15).max(300);

const onboardingStepSchema = z.enum(ONBOARDING_STEPS);

const paymentMethodSchema = z.enum([
  'pay_at_venue',
  'upi',
  'card',
  'netbanking',
  'wallet',
  'online',
  'other',
]);

const notificationChannelSchema = z.enum(['in_app', 'email', 'sms', 'whatsapp', 'push']);

const roleSchema = z.enum([
  'owner',
  'manager',
  'staff',
  'bookings_only',
  'customer',
  'platform_admin',
  'anonymous',
]);

const deviceTypeSchema = z.enum(['mobile', 'tablet', 'desktop', 'bot', 'unknown']);

const trafficSourceSchema = z.enum([
  'direct',
  'organic',
  'referral',
  'social',
  'paid',
  'email',
  'whatsapp',
  'unknown',
]);

const consentSchema = z.enum(['granted', 'denied']);

/** Common, non-PII context. IDs are opaque or UUIDs; client values are advisory. */
const contextSchema = z
  .object({
    tenant_id: z.string().uuid().optional(),
    venue_id: z.string().uuid().optional(),
    role: roleSchema.optional(),
    plan: slugSchema.optional(),
    device_type: deviceTypeSchema.optional(),
    locale: z
      .string()
      .max(10)
      .regex(/^[a-z]{2}(-[A-Z]{2})?$/)
      .optional(),
    app_version: z
      .string()
      .max(32)
      .regex(/^[0-9A-Za-z][0-9A-Za-z._-]*$/)
      .optional(),
    experiment_variant: slugSchema.optional(),
    session_id: z
      .string()
      .regex(/^[A-Za-z0-9_-]{8,64}$/)
      .optional(),
    route: routeSchema.optional(),
    source: trafficSourceSchema.optional(),
    utm_source: utmSchema.optional(),
    utm_medium: utmSchema.optional(),
    utm_campaign: utmSchema.optional(),
    utm_term: utmSchema.optional(),
    utm_content: utmSchema.optional(),
    consent: consentSchema.optional(),
  })
  .strict();

const emptyProperties = z.object({}).strict();

const webVitalNameSchema = z.enum(['LCP', 'CLS', 'INP', 'FCP', 'TTFB']);
const webVitalRatingSchema = z.enum(['good', 'needs-improvement', 'poor']);

/**
 * Event-specific property schemas. Add an event here and to
 * ANALYTICS_EVENT_NAMES, then document it in docs/ANALYTICS_SPEC.md.
 */
export const ANALYTICS_EVENT_SCHEMAS = {
  landing_viewed: emptyProperties,
  cta_clicked: z.object({ cta_id: slugSchema, placement: slugSchema.optional() }).strict(),
  pricing_viewed: z.object({ interval: z.enum(['monthly', 'annual', 'unknown']).optional() }).strict(),
  demo_requested: z.object({ channel: z.enum(['form', 'whatsapp', 'email', 'phone']) }).strict(),
  whatsapp_clicked: z.object({ placement: slugSchema }).strict(),
  signup_started: z.object({ method: z.enum(['email', 'phone', 'google', 'unknown']) }).strict(),
  signup_completed: z.object({ method: z.enum(['email', 'phone', 'google', 'unknown']) }).strict(),
  referral_link_visited: z.object({ referral_code: codeSchema }).strict(),

  onboarding_step_viewed: z.object({ step: onboardingStepSchema }).strict(),
  onboarding_step_completed: z.object({ step: onboardingStepSchema }).strict(),
  otp_requested: z.object({ channel: z.enum(['sms', 'whatsapp', 'email', 'truecaller']) }).strict(),
  otp_verified: z.object({ channel: z.enum(['sms', 'whatsapp', 'email', 'truecaller']) }).strict(),
  slug_checked: z.object({ available: z.boolean() }).strict(),
  slug_reserved: emptyProperties,
  resource_created: z
    .object({
      resource_type: z.enum(['court', 'ground', 'table', 'other']),
      sport: sportSchema.optional(),
    })
    .strict(),
  pricing_rule_created: z
    .object({
      rule_type: z.enum([
        'peak',
        'weekend',
        'special_date',
        'venue_wide',
        'court_specific',
        'other',
      ]),
    })
    .strict(),
  website_previewed: emptyProperties,
  venue_published: emptyProperties,
  onboarding_abandoned: z.object({ step: onboardingStepSchema }).strict(),

  first_calendar_view: emptyProperties,
  first_manual_booking_created: z.object({ amount_paise: amountPaiseSchema.optional() }).strict(),
  first_online_booking_received: z
    .object({ method: paymentMethodSchema, amount_paise: amountPaiseSchema.optional() })
    .strict(),
  first_review_request_opened: emptyProperties,
  staff_invited: z.object({ role: z.enum(['manager', 'staff', 'bookings_only']) }).strict(),
  qr_scan_succeeded: emptyProperties,
  daily_closing_completed: z.object({ bookings_count: countSchema }).strict(),
  activation_achieved: z
    .object({
      milestone: z.enum(['first_booking', 'first_online_booking', 'first_review', 'daily_closing']),
    })
    .strict(),

  venue_site_viewed: z.object({ sport: sportSchema.optional() }).strict(),
  book_cta_clicked: z.object({ placement: slugSchema }).strict(),
  sport_selected: z.object({ sport: sportSchema }).strict(),
  slot_viewed: z.object({ slots: countSchema.optional() }).strict(),
  slot_selected: z.object({ duration_minutes: durationSchema }).strict(),
  hold_created: z
    .object({ duration_minutes: durationSchema, amount_paise: amountPaiseSchema })
    .strict(),
  hold_expired: emptyProperties,
  checkout_started: z.object({ method: paymentMethodSchema }).strict(),
  payment_succeeded: z
    .object({ method: paymentMethodSchema, amount_paise: amountPaiseSchema })
    .strict(),
  payment_failed: z.object({ method: paymentMethodSchema, reason_code: reasonCodeSchema }).strict(),
  booking_confirmed: z
    .object({ method: paymentMethodSchema, amount_paise: amountPaiseSchema })
    .strict(),
  slot_conflict_shown: z.object({ reason_code: reasonCodeSchema }).strict(),
  details_submitted: z.object({ has_email: z.boolean().optional() }).strict(),
  booking_abandoned: z
    .object({ stage: z.enum(['court', 'time', 'details', 'pay']).optional() })
    .strict(),
  booking_cancelled: z
    .object({
      cancelled_by: z.enum(['customer', 'venue', 'system']),
      reason_code: reasonCodeSchema.optional(),
    })
    .strict(),
  booking_rescheduled: z.object({ lead_time_hours: z.number().int().min(0).max(8760).optional() }).strict(),

  provider_kyc_started: z.object({ provider: providerSchema }).strict(),
  provider_active: z.object({ provider: providerSchema }).strict(),
  payment_webhook_processed: z
    .object({ provider: providerSchema, event_type: eventTypeSchema })
    .strict(),
  refund_initiated: z
    .object({ provider: providerSchema, reason_code: reasonCodeSchema.optional() })
    .strict(),
  settlement_received: z
    .object({ provider: providerSchema, amount_paise: amountPaiseSchema })
    .strict(),

  notification_created: z
    .object({ channel: notificationChannelSchema, template: slugSchema })
    .strict(),
  notification_delivered_in_app: z.object({ template: slugSchema }).strict(),
  notification_opened: z.object({ template: slugSchema }).strict(),
  email_sent: z.object({ template: slugSchema }).strict(),
  email_bounced: z.object({ bounce_type: z.enum(['hard', 'soft', 'complaint', 'unknown']) }).strict(),
  email_opened: emptyProperties,
  preference_changed: z.object({ channel: notificationChannelSchema, enabled: z.boolean() }).strict(),

  review_request_eligible: emptyProperties,
  review_wa_link_opened: emptyProperties,
  review_request_skipped: z.object({ reason_code: reasonCodeSchema }).strict(),
  review_opt_out: emptyProperties,

  website_section_toggled: z.object({ section: slugSchema, visible: z.boolean() }).strict(),
  theme_changed: z.object({ preset_id: slugSchema.optional() }).strict(),
  website_published: emptyProperties,
  website_version_restored: emptyProperties,

  weekly_active_venue: z.object({ bookings_count: countSchema }).strict(),
  report_viewed: z.object({ report_type: slugSchema }).strict(),
  export_requested: z.object({ export_type: slugSchema }).strict(),
  feature_used: z.object({ feature: slugSchema }).strict(),

  error_boundary_shown: z.object({ error_code: reasonCodeSchema }).strict(),
  offline_banner_shown: emptyProperties,
  feedback_submitted: z
    .object({ category: slugSchema, rating: z.number().int().min(1).max(5).optional() })
    .strict(),
  nps_submitted: z.object({ score: z.number().int().min(0).max(10) }).strict(),

  powered_by_clicked: z.object({ placement: slugSchema }).strict(),
  referral_created: emptyProperties,
  referral_converted: emptyProperties,
  free_tool_used: z.object({ tool: slugSchema }).strict(),
  review_qr_poster_downloaded: emptyProperties,

  web_vital_reported: z
    .object({
      metric: webVitalNameSchema,
      value: z.number().finite().min(0).max(120_000),
      rating: webVitalRatingSchema,
      route: routeSchema,
    })
    .strict(),
} satisfies Record<AnalyticsEventName, z.ZodTypeAny>;

export type AnalyticsEventProps = {
  [K in AnalyticsEventName]: z.infer<(typeof ANALYTICS_EVENT_SCHEMAS)[K]>;
};

export type AnalyticsContext = z.infer<typeof contextSchema>;

export interface AnalyticsEventInput<N extends AnalyticsEventName = AnalyticsEventName> {
  event: N;
  properties: AnalyticsEventProps[N];
  context?: AnalyticsContext;
}

export type ValidatedAnalyticsEvent<N extends AnalyticsEventName = AnalyticsEventName> =
  AnalyticsEventInput<N>;

export type AnalyticsValidationErrorCode =
  | 'invalid_payload'
  | 'payload_too_large'
  | 'pii_detected'
  | 'unknown_event'
  | 'invalid_properties'
  | 'invalid_context';

export type AnalyticsValidationResult =
  | { ok: true; value: ValidatedAnalyticsEvent }
  | { ok: false; code: AnalyticsValidationErrorCode };

const envelopeSchema = z
  .object({
    event: eventNameSchema,
    properties: z.unknown(),
    context: contextSchema.optional(),
  })
  .strict();

export function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function isAnalyticsEventName(value: string): value is AnalyticsEventName {
  return (ANALYTICS_EVENT_NAMES as readonly string[]).includes(value);
}

export { containsLikelyPiiValue, containsPiiKey };

/**
 * Validate an analytics payload. Unknown events, unknown keys, oversized
 * payloads and PII-shaped keys/values are rejected before any forwarding.
 */
export function validateAnalyticsEvent(raw: unknown): AnalyticsValidationResult {
  if (!isPlainObject(raw)) return { ok: false, code: 'invalid_payload' };

  try {
    if (byteLength(JSON.stringify(raw)) > MAX_EVENT_BYTES) {
      return { ok: false, code: 'payload_too_large' };
    }
  } catch {
    return { ok: false, code: 'invalid_payload' };
  }

  if (containsPiiKey(raw) || containsLikelyPiiValue(raw)) {
    return { ok: false, code: 'pii_detected' };
  }

  if (typeof raw.event !== 'string' || !isAnalyticsEventName(raw.event)) {
    return { ok: false, code: 'unknown_event' };
  }

  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) {
    const contextIssue = envelope.error.issues.some((issue) => issue.path[0] === 'context');
    return { ok: false, code: contextIssue ? 'invalid_context' : 'invalid_payload' };
  }

  const propertiesSchema = ANALYTICS_EVENT_SCHEMAS[envelope.data.event];
  const properties = propertiesSchema.safeParse(envelope.data.properties);
  if (!properties.success) return { ok: false, code: 'invalid_properties' };
  if (Object.keys(properties.data as Record<string, unknown>).length > MAX_PROPERTY_KEYS) {
    return { ok: false, code: 'invalid_properties' };
  }

  const context = envelope.data.context;
  if (context && Object.keys(context).length > MAX_CONTEXT_KEYS) {
    return { ok: false, code: 'invalid_context' };
  }

  return {
    ok: true,
    value: {
      event: envelope.data.event,
      properties: properties.data as AnalyticsEventProps[typeof envelope.data.event],
      context,
    },
  };
}
