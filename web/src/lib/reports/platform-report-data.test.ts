import { describe, expect, it } from 'vitest';
import {
  buildActivationFunnel,
  buildVenueHealth,
  buildWeeklyBookingBuckets,
  computeMrr,
  computeTrialConversion,
  type PlatformBooking,
  type PlatformPaymentAccount,
  type PlatformReviewSetting,
  type PlatformSubscription,
  type PlatformVenue,
} from '../../components/reports/platform-report-data';

function venue(overrides: Partial<PlatformVenue> & { id: string; name: string; slug: string }): PlatformVenue {
  return {
    status: 'draft',
    submitted_at: null,
    owner_user_id: 'owner-a',
    published_branding_version_id: null,
    ...overrides,
  };
}

function subscription(overrides: Partial<PlatformSubscription> = {}): PlatformSubscription {
  return {
    status: 'trialing',
    monthly_price_paise: 99_900,
    plan: 'starter',
    trial_ends_at: null,
    ...overrides,
  };
}

describe('buildActivationFunnel', () => {
  it('counts current submitted, approved and public venues with unique owners', () => {
    const venues = [
      venue({ id: 'v1', name: 'Submitted', slug: 'submitted', status: 'pending_review', submitted_at: '2026-10-01T00:00:00Z', owner_user_id: 'owner-a' }),
      venue({ id: 'v2', name: 'Approved only', slug: 'approved', status: 'approved', owner_user_id: 'owner-a' }),
      venue({ id: 'v3', name: 'Draft', slug: 'draft', status: 'draft', owner_user_id: 'owner-b' }),
      venue({ id: 'v4', name: 'Public', slug: 'public', status: 'approved', owner_user_id: 'owner-b' }),
    ];
    const funnel = buildActivationFunnel(venues, ['v4'], 3);

    expect(funnel.map((step) => [step.key, step.count, step.owners])).toEqual([
      ['owners', 3, 3],
      ['submitted', 3, 2],
      ['approved', 2, 2],
      ['public', 1, 1],
    ]);
    expect(funnel[2].shareOfPrevious).toBeCloseTo(66.7, 1);
    expect(funnel[3].shareOfPrevious).toBe(50);
  });

  it('returns null shares when the previous stage is empty', () => {
    const funnel = buildActivationFunnel([], [], 0);
    expect(funnel[2].shareOfPrevious).toBeNull();
    expect(funnel[3].shareOfPrevious).toBeNull();
  });
});

describe('buildWeeklyBookingBuckets', () => {
  it('uses Monday-Sunday IST weeks and includes future slots in the current week', () => {
    const bookings: PlatformBooking[] = [
      { starts_at: '2026-10-26T20:00:00Z', status: 'confirmed', total_amount_paise: 100_000 }, // Tue 27 Oct IST
      { starts_at: '2026-11-01T20:00:00Z', status: 'confirmed', total_amount_paise: 200_000 }, // Mon 2 Nov IST (next week)
      { starts_at: '2026-10-31T10:00:00Z', status: 'cancelled_by_customer', total_amount_paise: 50_000 },
    ];
    const buckets = buildWeeklyBookingBuckets(bookings, '2026-11-01', 8);

    expect(buckets).toHaveLength(8);
    expect(buckets[7].from).toBe('2026-10-26');
    expect(buckets[7].to).toBe('2026-11-01');
    expect(buckets[7].bookings).toBe(1);
    expect(buckets[7].grossPaise).toBe(100_000);
    expect(buckets.reduce((sum, bucket) => sum + bucket.bookings, 0)).toBe(1);
  });
});

describe('computeMrr', () => {
  it('counts active subscriptions only and groups by plan', () => {
    const result = computeMrr([
      subscription({ status: 'active', plan: 'starter', monthly_price_paise: 99_900 }),
      subscription({ status: 'active', plan: 'growth', monthly_price_paise: 129_900 }),
      subscription({ status: 'trialing', plan: 'starter', monthly_price_paise: 99_900 }),
      subscription({ status: 'cancelled', plan: 'growth', monthly_price_paise: 129_900 }),
    ]);

    expect(result.mrrPaise).toBe(229_800);
    expect(result.activeCount).toBe(2);
    expect(result.plans).toEqual([
      { plan: 'growth', label: 'Growth', count: 1, mrrPaise: 129_900 },
      { plan: 'starter', label: 'Starter', count: 1, mrrPaise: 99_900 },
    ]);
  });
});

describe('computeTrialConversion', () => {
  it('uses current status for ended trials and reports lapsed and in-flight trials separately', () => {
    const result = computeTrialConversion(
      [
        subscription({ status: 'active', trial_ends_at: '2026-10-01T00:00:00Z' }),
        subscription({ status: 'cancelled', trial_ends_at: '2026-10-01T00:00:00Z' }),
        subscription({ status: 'trialing', trial_ends_at: '2026-12-01T00:00:00Z' }),
        subscription({ status: 'active', trial_ends_at: null }),
      ],
      '2026-11-01T00:00:00Z'
    );

    expect(result.trialsRecorded).toBe(3);
    expect(result.trialsEnded).toBe(2);
    expect(result.activeFromTrial).toBe(1);
    expect(result.lapsedFromTrial).toBe(1);
    expect(result.stillTrialing).toBe(1);
    expect(result.conversionPct).toBe(50);
  });
});

describe('buildVenueHealth', () => {
  it('checks approved venues only and returns exact readiness gaps', () => {
    const venues = [
      venue({ id: 'v1', name: 'Needs setup', slug: 'needs-setup', status: 'approved' }),
      venue({
        id: 'v2',
        name: 'Ready',
        slug: 'ready',
        status: 'approved',
        published_branding_version_id: 'branding-1',
      }),
      venue({ id: 'v3', name: 'Pending', slug: 'pending', status: 'pending_review' }),
    ];
    const accounts: PlatformPaymentAccount[] = [
      { venue_id: 'v2', kyc_status: 'verified' },
      { venue_id: 'v3', kyc_status: 'verified' },
    ];
    const reviewSettings: PlatformReviewSetting[] = [
      { venue_id: 'v2', enabled: true, google_review_url: 'https://g.page/r/example/review', place_id: null },
      { venue_id: 'v1', enabled: false, google_review_url: 'https://g.page/r/example/review', place_id: null },
    ];

    const health = buildVenueHealth(venues, accounts, reviewSettings);

    expect(health.checkedVenues).toBe(2);
    expect(health.paymentGaps).toBe(1);
    expect(health.websiteGaps).toBe(1);
    expect(health.reviewGaps).toBe(1);
    expect(health.cleanVenues).toBe(1);
    expect(health.rows).toHaveLength(1);
    expect(health.rows[0]).toMatchObject({
      id: 'v1',
      issues: ['payment', 'website', 'review'],
      paymentReady: false,
      websiteReady: false,
      reviewReady: false,
    });
  });
});
