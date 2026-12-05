import { test, expect } from '@playwright/test';

const venueSlug = process.env.E2E_VENUE_SLUG;

test.describe('venue booking widget', () => {
  test.skip(!venueSlug, 'E2E_VENUE_SLUG is not configured');

  for (const width of [320, 390, 768, 1280]) {
    test(`booking controls fit and meet touch targets at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(`/t/${venueSlug}`);
      expect(response?.status()).toBe(200);

      const booking = page.locator('#book');
      await expect(booking.getByRole('heading', { name: 'Book a slot' })).toBeVisible();

      const overflow = await booking.evaluate((element) => element.scrollWidth <= element.clientWidth + 1);
      expect(overflow).toBe(true);
      const pageOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
      );
      expect(pageOverflow).toBe(true);

      const controls = booking.locator('button:visible');
      const count = await controls.count();
      for (let index = 0; index < Math.min(count, 14); index += 1) {
        const box = await controls.nth(index).boundingBox();
        if (box) expect(box.height).toBeGreaterThanOrEqual(44);
      }

      const dock = page.getByRole('link', { name: 'Pick a slot' });
      if (width < 1024) {
        await expect(dock).toBeVisible();
      } else {
        await expect(dock).toHaveCount(0);
      }
    });
  }

  test('selecting a slot updates the mobile dock and opens the booking form', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/t/${venueSlug}`);

    const available = page.locator('#book button[data-slot-status="available"]').first();
    if ((await available.count()) === 0) {
      test.skip(true, 'No available slot in the current week for E2E_VENUE_SLUG');
    }
    await available.click();

    const selectedDock = page.getByRole('region', { name: 'Selected slot' });
    await expect(selectedDock).toBeVisible();
    await expect(selectedDock.getByRole('link', { name: /Continue to details/ })).toBeVisible();

    await selectedDock.getByRole('link', { name: /Continue to details/ }).click();
    await expect(page.locator('#booking-details')).toBeVisible();
    await expect(page.getByLabel('Full name')).toBeVisible();
    await expect(page.getByLabel('Mobile')).toBeVisible();
    await expect(selectedDock).toBeHidden();
  });

  test('reduced motion keeps the slot and checkout path usable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/t/${venueSlug}`);

    const available = page.locator('#book button[data-slot-status="available"]').first();
    if ((await available.count()) === 0) {
      test.skip(true, 'No available slot in the current week for E2E_VENUE_SLUG');
    }
    await available.click();
    await page.getByRole('link', { name: /Continue to details/ }).click();
    await expect(page.locator('#booking-details')).toBeVisible();
    await expect(page.getByRole('button', { name: /Reserve for/ })).toBeVisible();
  });
});
