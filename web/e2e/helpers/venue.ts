import type { APIRequestContext, Page } from '@playwright/test';

export interface PublicVenueRef {
  slug: string;
  name: string;
  id?: string;
}

export type SlotStatus = 'available' | 'held' | 'booked' | 'blocked' | 'past';

export interface SlotFixture {
  slot_id: string;
  court_id: string;
  court_name: string;
  date_str: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  original_price_paise?: number;
  promotion_label?: string;
  promotion_discount_paise?: number;
  status: SlotStatus;
  is_peak_hour: boolean;
}

export function slot(input: {
  start: string;
  end: string;
  price?: number;
  status?: SlotStatus;
  peak?: boolean;
  courtId?: string;
  courtName?: string;
  originalPrice?: number;
}): SlotFixture {
  const start = input.start.length === 5 ? input.start : `${input.start}:00`;
  return {
    slot_id: `slot-${start.replace(':', '')}-${input.status || 'available'}`,
    court_id: input.courtId || 'e2e-court',
    court_name: input.courtName || 'Court 1 (5-a-side)',
    date_str: '2026-01-01',
    start_time: start,
    end_time: input.end.length === 5 ? input.end : `${input.end}:00`,
    duration_minutes: 60,
    price_paise: input.price ?? 80000,
    original_price_paise: input.originalPrice,
    status: input.status || 'available',
    is_peak_hour: Boolean(input.peak),
  };
}

export async function firstPublicVenue(request: APIRequestContext): Promise<PublicVenueRef | null> {
  const response = await request.get('/api/v1/public/venues?limit=1');
  if (!response.ok()) return null;
  const payload = (await response.json().catch(() => null)) as
    | { data?: Array<{ id?: string; slug?: string; name?: string }> }
    | null;
  const venue = payload?.data?.[0];
  if (!venue?.slug) return null;
  return { id: venue.id, slug: venue.slug, name: venue.name || venue.slug };
}

export function venuePath(venue: PublicVenueRef): string {
  return `/t/${venue.slug}`;
}

type SlotReply =
  | { status?: number; body: unknown }
  | Promise<{ status?: number; body: unknown }>;

/**
 * Intercepts the client-side availability request. The real booking inventory
 * lives in Postgres; these tests only exercise the picker UI contract.
 */
export async function interceptSlots(
  page: Page,
  reply: (url: URL, callIndex: number) => SlotReply
): Promise<void> {
  let calls = 0;
  await page.route(/\/api\/slots(?:\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    const result = await reply(url, calls);
    calls += 1;
    await route.fulfill({
      status: result.status ?? 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify(result.body),
    });
  });
}

export async function interceptBookingCreate(
  page: Page,
  booking: { public_code: string; amount_paise: number; lookup_token?: string }
): Promise<void> {
  await page.route(/\/api\/bookings$/, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ booking, lookup_token: booking.lookup_token }),
    });
  });
}
