import { test, expect } from '@playwright/test';
import { CONSENT_COOKIE, createConsent, serializeConsent } from '../src/lib/consent/types';
import { firstPublicVenue, interceptSlots, slot, venuePath } from './helpers/venue';

const PUBLIC_PATHS = [
  '/',
  '/for-players',
  '/about',
  '/faq',
  '/contact',
  '/tools',
  '/how-it-works',
  '/for-owners',
  '/demo/venue',
  '/login',
  '/booking/lookup',
];

async function horizontalOverflow(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    return Math.max(doc.scrollWidth, body.scrollWidth) - doc.clientWidth;
  });
}

test.describe('320px mobile layout', () => {
  test.use({ viewport: { width: 320, height: 720 } });

  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: CONSENT_COOKIE,
        value: serializeConsent(createConsent(false, false)),
        url: process.env.E2E_BASE_URL || 'http://localhost:3000',
      },
    ]);
  });

  test('public pages do not scroll horizontally', async ({ page }) => {
    test.slow();
    for (const path of PUBLIC_PATHS) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const overflow = await horizontalOverflow(page);
      expect(overflow, `${path} overflows the 320px viewport by ${overflow}px`).toBeLessThanOrEqual(1);
    }
  });

  test('primary mobile controls meet the 44px target', async ({ page }) => {
    await page.goto('/');

    const menu = page.getByRole('button', { name: 'Open menu' });
    const menuBox = await menu.boundingBox();
    expect(menuBox, 'Open menu should be measurable').not.toBeNull();
    expect(menuBox!.height, 'Open menu height').toBeGreaterThanOrEqual(44);
    expect(menuBox!.width, 'Open menu width').toBeGreaterThanOrEqual(44);

    await menu.click();
    const theme = page.getByRole('button', { name: 'Change theme' });
    await expect(theme).toBeVisible();
    const themeBox = await theme.boundingBox();
    expect(themeBox, 'Change theme should be measurable').not.toBeNull();
    expect(themeBox!.height, 'Change theme height').toBeGreaterThanOrEqual(44);
    expect(themeBox!.width, 'Change theme width').toBeGreaterThanOrEqual(43.5);
    await page.keyboard.press('Escape');

    const submit = page.getByRole('link', { name: /Get my turf online/i }).first();
    const submitBox = await submit.boundingBox();
    expect(submitBox, 'primary owner CTA should be measurable').not.toBeNull();
    expect(submitBox!.height, 'primary owner CTA height').toBeGreaterThanOrEqual(44);

    const calculator = page.getByLabel('Bookings / month');
    const calculatorBox = await calculator.boundingBox();
    expect(calculatorBox, 'calculator input should be measurable').not.toBeNull();
    expect(calculatorBox!.height, 'calculator input height').toBeGreaterThanOrEqual(44);
  });

  test('venue page and picker do not overflow on a small phone', async ({ page, request }) => {
    const venue = await firstPublicVenue(request);
    test.skip(!venue, 'No public venue is available for the venue-page mobile layout check.');

    await interceptSlots(page, () => ({
      body: {
        slots: [
          slot({ start: '06:00', end: '07:00', price: 80000 }),
          slot({ start: '18:00', end: '19:00', price: 100000, peak: true }),
        ],
      },
    }));

    await page.goto(venuePath(venue!));
    await expect(page.getByRole('heading', { name: 'Book a slot' })).toBeVisible();
    const overflow = await horizontalOverflow(page);
    expect(overflow, `venue page overflows the 320px viewport by ${overflow}px`).toBeLessThanOrEqual(1);

    const dayRail = page
      .locator('#book [role="group"][aria-labelledby="booking-date-label"]')
      .first();
    if ((await dayRail.count()) === 0) {
      const seeTimes = page.getByRole('button', { name: /See available times|See times/ }).first();
      await expect(async () => {
        await seeTimes.click();
        await expect(dayRail).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 15_000 });
    }
    await expect(dayRail).toBeVisible();
    const railOverflow = await dayRail.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(railOverflow).toBeGreaterThan(0);

    const stickyBar = page.getByRole('link', { name: 'Pick a slot' });
    if (await stickyBar.isVisible()) {
      const box = await stickyBar.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    const slotButton = page.getByRole('button', { name: /6:00 am to 7:00 am, .*800, available/i });
    const slotBox = await slotButton.boundingBox();
    expect(slotBox!.height).toBeGreaterThanOrEqual(44);
    expect(slotBox!.width).toBeGreaterThanOrEqual(44);
  });
});
