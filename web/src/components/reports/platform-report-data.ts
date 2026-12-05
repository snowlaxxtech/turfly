/**
 * Pure aggregation helpers for the platform-admin overview.
 *
 * Definitions are intentionally explicit because these numbers drive
 * operational decisions. No metric here invents a cohort, conversion event or
 * cash-collection figure that the database does not record.
 */

import {
  addDaysIso,
  formatDayMonth,
  isIsoDate,
  localDateKey,
  mondayOfDate,
  toPaise,
} from './report-format';

export const LIVE_BOOKING_STATUSES = ['confirmed', 'checked_in', 'completed'] as const;

export interface PlatformVenue {
  id: string;
  name: string;
  slug: string;
  status: string;
  submitted_at: string | null;
  owner_user_id: string | null;
  published_branding_version_id: string | null;
  created_at?: string | null;
  city?: string | null;
  locality?: string | null;
}

export interface PlatformSubscription {
  status: string;
  monthly_price_paise: number | string | null;
  plan: string;
  trial_ends_at: string | null;
}

export interface PlatformBooking {
  starts_at: string;
  status: string;
  total_amount_paise?: number | string | null;
}

export interface PlatformPaymentAccount {
  venue_id: string;
  kyc_status: string | null;
}

export interface PlatformReviewSetting {
  venue_id: string;
  enabled: boolean | null;
  google_review_url: string | null;
  place_id: string | null;
}

export interface FunnelStep {
  key: 'owners' | 'submitted' | 'approved' | 'public';
  label: string;
  count: number;
  owners: number;
  shareOfPrevious: number | null;
  definition: string;
}

export interface WeeklyBookingBucket {
  key: string;
  label: string;
  from: string;
  to: string;
  bookings: number;
  grossPaise: number;
  isCurrent: boolean;
}

export interface MrrResult {
  mrrPaise: number;
  activeCount: number;
  plans: { plan: string; label: string; count: number; mrrPaise: number }[];
}

export interface TrialConversionResult {
  trialsRecorded: number;
  trialsEnded: number;
  activeFromTrial: number;
  atRiskFromTrial: number;
  lapsedFromTrial: number;
  stillTrialing: number;
  conversionPct: number | null;
}

export type VenueIssue = 'payment' | 'website' | 'review';

export interface VenueHealthRow {
  id: string;
  name: string;
  slug: string;
  issues: VenueIssue[];
  paymentReady: boolean;
  websiteReady: boolean;
  reviewReady: boolean;
}

export interface VenueHealthResult {
  checkedVenues: number;
  paymentGaps: number;
  websiteGaps: number;
  reviewGaps: number;
  cleanVenues: number;
  rows: VenueHealthRow[];
}

export const VENUE_ISSUE_LABELS: Record<VenueIssue, string> = {
  payment: 'No verified payment gateway',
  website: 'Website branding not published',
  review: 'Review link not enabled',
};

function percentage(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function uniqueOwnerCount(venues: PlatformVenue[]): number {
  return new Set(venues.map((v) => v.owner_user_id).filter((id): id is string => Boolean(id))).size;
}

export function isSubmittedVenue(venue: PlatformVenue): boolean {
  return Boolean(venue.submitted_at) || venue.status !== 'draft';
}

/**
 * Current snapshot of the supply funnel. Venue stages are comparable to each
 * other (approved ÷ submitted, public ÷ approved). The owner-account stage is
 * not a denominator for venue counts because one owner may operate many venues.
 */
export function buildActivationFunnel(
  venues: PlatformVenue[],
  publicVenueIds: string[],
  ownerCount: number
): FunnelStep[] {
  const submitted = venues.filter(isSubmittedVenue);
  const approved = venues.filter((v) => v.status === 'approved');
  const publicIds = new Set(publicVenueIds);
  const publicVenues = venues.filter((v) => publicIds.has(v.id));

  return [
    {
      key: 'owners',
      label: 'Owner accounts',
      count: ownerCount,
      owners: ownerCount,
      shareOfPrevious: null,
      definition: 'Rows in owner_accounts. This is the account base, not a venue count.',
    },
    {
      key: 'submitted',
      label: 'Venues submitted',
      count: submitted.length,
      owners: uniqueOwnerCount(submitted),
      shareOfPrevious: null,
      definition:
        'Venues with a recorded submitted_at, or any status other than draft. A current-state count, not a historical cohort.',
    },
    {
      key: 'approved',
      label: 'Venues approved',
      count: approved.length,
      owners: uniqueOwnerCount(approved),
      shareOfPrevious: percentage(approved.length, submitted.length),
      definition: 'Venues whose current status is approved. Approval alone does not make a venue public.',
    },
    {
      key: 'public',
      label: 'Venues public',
      count: publicVenues.length,
      owners: uniqueOwnerCount(publicVenues),
      shareOfPrevious: percentage(publicVenues.length, approved.length),
      definition:
        'Approved venues with an active subscription entitlement and within their active-court limit (public_venues view).',
    },
  ];
}

export function isLiveBooking(status: string): boolean {
  return (LIVE_BOOKING_STATUSES as readonly string[]).includes(status);
}

/**
 * Calendar weeks (Mon-Sun), oldest first, ending with the week containing
 * `todayIst`. The current week includes future slots through Sunday so the
 * dashboard shows booked demand rather than only elapsed days.
 */
export function buildWeeklyBookingBuckets(
  bookings: PlatformBooking[],
  todayIst: string,
  weeks = 8
): WeeklyBookingBucket[] {
  if (!isIsoDate(todayIst) || weeks <= 0) return [];
  const currentMonday = mondayOfDate(todayIst);
  const buckets: WeeklyBookingBucket[] = [];

  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const from = addDaysIso(currentMonday, -7 * offset);
    const to = addDaysIso(from, 6);
    buckets.push({
      key: from,
      label: `${formatDayMonth(from)} - ${formatDayMonth(to)}`,
      from,
      to,
      bookings: 0,
      grossPaise: 0,
      isCurrent: offset === 0,
    });
  }

  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const booking of bookings) {
    if (!isLiveBooking(booking.status)) continue;
    const date = localDateKey(booking.starts_at);
    if (!date || date < buckets[0].from || date > buckets[buckets.length - 1].to) continue;
    const bucket = byKey.get(mondayOfDate(date));
    if (!bucket) continue;
    bucket.bookings += 1;
    bucket.grossPaise += toPaise(booking.total_amount_paise);
  }

  return buckets;
}

/** Active-only list-price MRR. Manual invoices are not cash collected. */
export function computeMrr(subscriptions: PlatformSubscription[]): MrrResult {
  const active = subscriptions.filter((s) => s.status === 'active');
  const planMap = new Map<string, { plan: string; label: string; count: number; mrrPaise: number }>();

  for (const subscription of active) {
    const plan = subscription.plan || 'unknown';
    const label = plan.charAt(0).toUpperCase() + plan.slice(1).replace(/_/g, ' ');
    const existing = planMap.get(plan) ?? { plan, label, count: 0, mrrPaise: 0 };
    existing.count += 1;
    existing.mrrPaise += toPaise(subscription.monthly_price_paise);
    planMap.set(plan, existing);
  }

  return {
    mrrPaise: active.reduce((sum, s) => sum + toPaise(s.monthly_price_paise), 0),
    activeCount: active.length,
    plans: Array.from(planMap.values()).sort((a, b) => b.mrrPaise - a.mrrPaise),
  };
}

/**
 * Snapshot trial conversion. A subscription counts as converted only if its
 * recorded trial has ended and its current status is active. There is no
 * subscription status history, so a subscription that paid and later cancelled
 * cannot be distinguished from one that never converted.
 */
export function computeTrialConversion(
  subscriptions: PlatformSubscription[],
  nowIso: string
): TrialConversionResult {
  const now = Date.parse(nowIso);
  const withTrial = subscriptions.filter((s) => Boolean(s.trial_ends_at));
  const ended = withTrial.filter((s) => Date.parse(s.trial_ends_at as string) <= now);
  const activeFromTrial = ended.filter((s) => s.status === 'active');
  const atRiskFromTrial = ended.filter((s) => s.status === 'past_due' || s.status === 'grace');
  const stillTrialing = withTrial.filter(
    (s) => Date.parse(s.trial_ends_at as string) > now && s.status === 'trialing'
  );
  const lapsedFromTrial = ended.filter(
    (s) => !['active', 'past_due', 'grace'].includes(s.status)
  );

  return {
    trialsRecorded: withTrial.length,
    trialsEnded: ended.length,
    activeFromTrial: activeFromTrial.length,
    atRiskFromTrial: atRiskFromTrial.length,
    lapsedFromTrial: lapsedFromTrial.length,
    stillTrialing: stillTrialing.length,
    conversionPct: percentage(activeFromTrial.length, ended.length),
  };
}

/**
 * Health checks for approved venues only. Each flag is an activation/readiness
 * gap, not an allegation of breakage:
 * - payment: no gateway account with kyc_status = verified
 * - website: no published branding version
 * - review: review requests not enabled with a resolvable Google link
 */
export function buildVenueHealth(
  venues: PlatformVenue[],
  paymentAccounts: PlatformPaymentAccount[],
  reviewSettings: PlatformReviewSetting[]
): VenueHealthResult {
  const approved = venues.filter((v) => v.status === 'approved');
  const verifiedPayment = new Set(
    paymentAccounts.filter((a) => a.kyc_status === 'verified').map((a) => a.venue_id)
  );
  const reviewReady = new Set(
    reviewSettings
      .filter((s) => Boolean(s.enabled) && Boolean(s.google_review_url || s.place_id))
      .map((s) => s.venue_id)
  );

  const rows: VenueHealthRow[] = approved.map((venue) => {
    const paymentReady = verifiedPayment.has(venue.id);
    const websiteReady = Boolean(venue.published_branding_version_id);
    const reviewConfigured = reviewReady.has(venue.id);
    const issues: VenueIssue[] = [];
    if (!paymentReady) issues.push('payment');
    if (!websiteReady) issues.push('website');
    if (!reviewConfigured) issues.push('review');
    return {
      id: venue.id,
      name: venue.name,
      slug: venue.slug,
      issues,
      paymentReady,
      websiteReady,
      reviewReady: reviewConfigured,
    };
  });

  return {
    checkedVenues: rows.length,
    paymentGaps: rows.filter((row) => row.issues.includes('payment')).length,
    websiteGaps: rows.filter((row) => row.issues.includes('website')).length,
    reviewGaps: rows.filter((row) => row.issues.includes('review')).length,
    cleanVenues: rows.filter((row) => row.issues.length === 0).length,
    rows: rows
      .filter((row) => row.issues.length > 0)
      .sort((a, b) => b.issues.length - a.issues.length || a.name.localeCompare(b.name)),
  };
}

export function totalIssues(rows: VenueHealthRow[]): number {
  return rows.reduce((sum, row) => sum + row.issues.length, 0);
}
