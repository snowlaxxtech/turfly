import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { firstPublicVenue, interceptSlots, slot, venuePath, type PublicVenueRef } from './helpers/venue';

async function bookableVenue(request: Parameters<typeof firstPublicVenue>[0]): Promise<PublicVenueRef | null> {
  return firstPublicVenue(request);
}

async function selectAndFill(page: Page, venue: PublicVenueRef) {
  await page.goto(venuePath(venue));
  const available = page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ });
  await expect(available).toBeVisible();
  await available.click();

  await expect(page.locator('#booking-details')).toBeVisible();
  await page.getByLabel('Full name').fill('QA Concurrency');
  await page.getByLabel('Mobile').fill('98765 43210');
}

async function mockSlots(page: Page) {
  await interceptSlots(page, () => ({
    body: {
      timezone: 'Asia/Kolkata',
      slots: [slot({ start: '06:00', end: '07:00', price: 80000 })],
    },
  }));
}

function mockBookingConflicts(context: BrowserContext, firstStatus = 201) {
  let posts = 0;
  const responses: number[] = [];
  context.route(/\/api\/bookings$/, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    posts += 1;
    const status = posts === 1 ? firstStatus : 409;
    responses.push(status);
    await new Promise((resolve) => setTimeout(resolve, posts === 1 ? 350 : 0));
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(
        status === 201
          ? {
              ok: true,
              booking: { id: 'qa-booking-1', public_code: 'TF-QA-01', amount_paise: 80000, status: 'confirmed' },
              lookup_token: 'qa-lookup-token',
            }
          : { error: 'slot_not_available' },
      ),
    });
  });
  return {
    get posts() {
      return posts;
    },
    responses,
  };
}

test.describe('double-booking and hold assumptions (mocked API, no database writes)', () => {
  let venue: PublicVenueRef | null = null;

  test.beforeAll(async ({ request }) => {
    venue = await bookableVenue(request);
  });

  test.beforeEach(() => {
    test.skip(!venue, 'No public venue is available; route interception needs a rendered venue page.');
    test.setTimeout(90_000);
  });

  test('states the ten-minute hold contract on the picker', async ({ page }) => {
    await mockSlots(page);
    await page.goto(venuePath(venue!));
    await expect(
      page.getByText('Choose a date and time. Slots are held for 10 minutes during checkout.'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Book a slot' })).toBeVisible();
  });

  test('disables the reserve button while the first request is in flight', async ({ page, context }) => {
    await mockSlots(page);
    const calls = mockBookingConflicts(context);
    await selectAndFill(page, venue!);

    const submit = page.locator('#booking-details button[type="submit"]');
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(submit).toBeDisabled();
    expect(calls.posts, 'a second click must not post while the first request is in flight').toBe(1);

    await expect(page.getByRole('heading', { name: 'Booking confirmed' })).toBeVisible();
    expect(calls.posts).toBe(1);
  });

  test('a second client sees a conflict without losing the form', async ({ page, context }) => {
    const second = await context.newPage();
    await mockSlots(page);
    await mockSlots(second);
    const calls = mockBookingConflicts(context);

    await selectAndFill(page, venue!);
    await page.locator('#booking-details button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: 'Booking confirmed' })).toBeVisible();

    await selectAndFill(second, venue!);
    const secondSubmit = second.locator('#booking-details button[type="submit"]');
    await secondSubmit.click();

    await expect(second.locator('#booking-details [role="alert"]')).toContainText(
      /slot_not_available|taken|conflict|unavailable/i,
    );
    await expect(second.locator('#booking-details')).toBeVisible();
    await expect(secondSubmit).toBeEnabled();
    expect(calls.responses).toEqual([201, 409]);
    await second.close();
  });
});

const holdJson = process.env.E2E_CONCURRENCY_HOLD_JSON;
const allowWrites = process.env.E2E_ALLOW_BOOKING_WRITES === '1';

test.describe('double-booking runtime integration (guarded, real database)', () => {
  test.skip(
    !holdJson || !allowWrites,
    'Set E2E_ALLOW_BOOKING_WRITES=1 and E2E_CONCURRENCY_HOLD_JSON against a disposable non-production project.',
  );

  test('two parallel holds for the same court and time return one 201 and one 409', async ({ request, baseURL }) => {
    const target = new URL(baseURL || 'http://localhost:3000');
    const allowedHosts = (process.env.E2E_CONCURRENCY_ALLOWED_HOSTS || 'localhost,127.0.0.1')
      .split(',')
      .map((host) => host.trim())
      .filter(Boolean);
    test.skip(!allowedHosts.includes(target.hostname), `Refusing to write holds to ${target.hostname}.`);

    let body: unknown = null;
    try {
      body = JSON.parse(holdJson!);
    } catch {
      test.skip(true, 'E2E_CONCURRENCY_HOLD_JSON is not valid JSON.');
    }

    const responses = await Promise.all([
      request.post('/api/v1/booking-holds', { data: body }),
      request.post('/api/v1/booking-holds', { data: body }),
    ]);
    const statuses = responses.map((response) => response.status()).sort((a, b) => a - b);

    expect(statuses, 'exactly one hold may win the exclusion constraint').toEqual([201, 409]);

    const conflict = responses.find((response) => response.status() === 409);
    const conflictText = await conflict!.text();
    expect(conflictText).toMatch(/slot_not_available|conflict|exclusion|available/i);
  });
});
