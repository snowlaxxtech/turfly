import { test, expect } from '@playwright/test';
import {
  firstPublicVenue,
  interceptBookingCreate,
  interceptSlots,
  slot,
  venuePath,
  type PublicVenueRef,
} from './helpers/venue';

/**
 * Booking picker contract tests.
 *
 * `/api/slots` is always mocked with Playwright route interception. When the
 * local Supabase project has no public venue, `scripts/e2e-dev-server.mjs`
 * serves a deterministic fixture venue so the real BookingWidget still renders.
 * No booking POST reaches a database.
 */
test.describe('booking picker states (mocked /api/slots)', () => {
  let venue: PublicVenueRef | null = null;

  test.beforeAll(async ({ request }) => {
    venue = await firstPublicVenue(request);
  });

  test.beforeEach(() => {
    test.skip(!venue, 'No public venue is available; route interception needs a rendered venue page.');
    test.setTimeout(90_000);
  });

  test('renders available, held, booked and blocked slots with honest labels', async ({ page }) => {
    await interceptSlots(page, () => ({
      body: {
        timezone: 'Asia/Kolkata',
        slots: [
          slot({ start: '06:00', end: '07:00', price: 80000 }),
          slot({ start: '07:00', end: '08:00', price: 80000, status: 'held' }),
          slot({ start: '08:00', end: '09:00', price: 85000, status: 'booked' }),
          slot({ start: '09:00', end: '10:00', price: 100000, status: 'blocked', peak: true }),
          slot({ start: '10:00', end: '11:00', price: 80000, status: 'past' }),
          slot({ start: '18:00', end: '19:00', price: 100000, peak: true }),
        ],
      },
    }));

    await page.goto(venuePath(venue!));

    await expect(page.getByRole('heading', { name: 'Book a slot' })).toBeVisible();
    await expect(page.getByText('Choose a date and time. Slots are held for 10 minutes during checkout.')).toBeVisible();

    const available = page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ });
    await expect(available).toBeVisible();
    await expect(page.getByRole('button', { name: /07:00 to 08:00, .*800, On hold/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /08:00 to 09:00, .*850, Booked/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /09:00 to 10:00, .*1,000, Unavailable, peak rate/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /10:00 to 11:00, .*800, Past/ })).toBeDisabled();
    await expect(page.locator('[data-slot-status="held"]')).toHaveCount(1);
    await expect(page.locator('[data-slot-status="booked"]')).toHaveCount(1);
    await expect(page.locator('[data-slot-status="blocked"]')).toHaveCount(1);
    await expect(page.locator('[data-slot-status="past"]')).toHaveCount(1);
    await expect(page.getByText('On hold', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Booked', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Unavailable', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Past', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Peak rate', { exact: true }).first()).toBeVisible();
  });

  test('opens the details form from the keyboard and keeps a11y labels', async ({ page }) => {
    await interceptSlots(page, () => ({
      body: {
        timezone: 'Asia/Kolkata',
        slots: [slot({ start: '06:00', end: '07:00', price: 80000 })],
      },
    }));

    await page.goto(venuePath(venue!));
    const available = page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ });
    await expect(available).toBeVisible();

    await available.focus();
    await expect(available).toBeFocused();
    await page.keyboard.press('Enter');

    const details = page.locator('#booking-details');
    await expect(details).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Confirm your slot' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Reserve for .*800/ })).toBeVisible();
    await expect(page.getByLabel('Full name')).toBeVisible();
    await expect(page.getByLabel('Mobile')).toBeVisible();
    await expect(page.getByLabel('Email (optional)')).toBeVisible();

    await expect(page.locator('#bw-pay-venue')).toBeChecked();
    await expect(page.locator('#bw-pay-online')).toBeDisabled();
    await expect(page.getByText('This venue has not connected a payment gateway yet.')).toBeVisible();

    await page.getByRole('button', { name: 'Change time' }).click();
    await expect(details).toHaveCount(0);
    await expect(available).toBeVisible();
  });

  test('validates guest details before posting a booking', async ({ page }) => {
    await interceptSlots(page, () => ({
      body: { slots: [slot({ start: '06:00', end: '07:00', price: 80000 })] },
    }));
    await interceptBookingCreate(page, {
      public_code: 'TF-E2E-01',
      amount_paise: 80000,
      lookup_token: 'e2e-lookup-token',
    });

    await page.goto(venuePath(venue!));
    await page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ }).click();

    const reserve = page.getByRole('button', { name: /Reserve for/ });
    await page.getByLabel('Full name').fill('   ');
    await reserve.click();
    await expect(page.getByText('Enter the name on the booking.')).toBeVisible();

    await page.getByLabel('Full name').fill('E2E Player');
    await page.getByLabel('Mobile').fill('123');
    await reserve.click();
    await expect(page.getByText('Enter a valid 10 digit mobile number.')).toBeVisible();

    await page.getByLabel('Mobile').fill('98765 43210');
    const created = page.waitForRequest((request) => request.url().endsWith('/api/bookings') && request.method() === 'POST');
    await reserve.click();

    const payload = (await created).postDataJSON();
    expect(payload).toMatchObject({
      customer_name: 'E2E Player',
      customer_phone: '+919876543210',
      payment_method: 'pay_at_venue',
    });
    expect(payload).not.toHaveProperty('amount_paise');
    expect(payload).not.toHaveProperty('price_paise');

    await expect(page.getByRole('heading', { name: 'Booking confirmed' })).toBeVisible();
    await expect(page.getByText('TF-E2E-01')).toBeVisible();
    await expect(page.getByRole('link', { name: /Open secure pass/ })).toHaveAttribute(
      'href',
      /token=e2e-lookup-token/
    );
  });

  test('shows the closed-day state when no slots are returned', async ({ page }) => {
    await interceptSlots(page, () => ({ body: { slots: [] } }));

    await page.goto(venuePath(venue!));
    await expect(page.getByText('Closed on this date', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('This court has no sessions scheduled. Pick another date.')).toBeVisible();
    await expect(page.getByRole('button', { name: /closed/i }).first()).toBeVisible();
  });

  test('shows the availability error and recovers after refresh', async ({ page }) => {
    let fail = true;
    await interceptSlots(page, () =>
      fail
        ? { status: 503, body: { error: 'Availability did not load for this date.' } }
        : { body: { slots: [slot({ start: '06:00', end: '07:00', price: 80000 })] } }
    );

    await page.goto(venuePath(venue!));
    const alert = page.locator('#book [role="alert"]');
    await expect(alert).toContainText('Availability did not load');
    await expect(alert).toContainText('Availability did not load for this date.');
    await expect(page.getByRole('status').getByText('Availability did not load')).toBeVisible();

    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Availability did not load for this date.')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ })).toBeVisible();
  });

  test('shows a loading state while the day is in flight', async ({ page }) => {
    await interceptSlots(page, async () => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return { body: { slots: [slot({ start: '06:00', end: '07:00', price: 80000 })] } };
    });

    await page.goto(venuePath(venue!));
    await expect(page.getByText('Checking this day')).toBeVisible();
    await expect(page.locator('.animate-pulse').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /06:00 to 07:00, .*800, available/ })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Checking this day')).toHaveCount(0);
  });

  test('advances to the next week and back', async ({ page }) => {
    await interceptSlots(page, () => ({ body: { slots: [] } }));

    await page.goto(venuePath(venue!));
    const previous = page.getByRole('button', { name: 'Previous week' });
    const next = page.getByRole('button', { name: 'Next week' });
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    await next.click();
    await expect(previous).toBeEnabled();
    await expect(page.getByText('Closed on this date', { exact: true }).first()).toBeVisible();

    await previous.click();
    await expect(previous).toBeDisabled();
  });
});
