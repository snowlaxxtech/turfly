import { test, expect } from '@playwright/test';
import { CONSENT_COOKIE, createConsent, serializeConsent } from '../src/lib/consent/types';
import { QA_VIEWPORT_WIDTHS } from './helpers/visual-contract';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';

test.describe('sample venue section rendering', () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: CONSENT_COOKIE,
        value: serializeConsent(createConsent(false, false)),
        url: baseURL,
      },
    ]);
  });

  for (const width of QA_VIEWPORT_WIDTHS) {
    test(`core sections render without horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/demo/venue', { waitUntil: 'domcontentloaded' });

      await expect(page.getByRole('heading', { level: 1 })).toContainText('Turfly Testing Arena');
      await expect(page.getByText('This is a design preview with placeholder data.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'A clear view of the space.' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Courts and prices' })).toBeVisible();
      await expect(page.getByText('Facilities')).toBeVisible();
      await expect(page.getByText('Opening hours')).toBeVisible();
      await expect(page.getByText('Policies')).toBeVisible();
      await expect(page.getByText('No reviews yet')).toBeVisible();
      await expect(page.getByText(/bookings are disabled/i)).toBeVisible();
      await expect(page.getByText(/Reserve for/)).toHaveCount(0);

      const overflow = await page.evaluate(
        () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth,
      );
      expect(overflow, `sample venue overflows at ${width}px`).toBeLessThanOrEqual(1);

      if (width < 768) {
        const tooSmall = await page.locator('main a:visible, main button:visible').evaluateAll((elements) =>
          elements
            .map((element) => {
              const rect = element.getBoundingClientRect();
              return {
                label: element.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40) || element.tagName,
                width: rect.width,
                height: rect.height,
              };
            })
            .filter((item) => item.width > 0 && item.height > 0 && item.height < 44),
        );
        expect(tooSmall, `controls under 44px at ${width}px: ${JSON.stringify(tooSmall)}`).toEqual([]);
      }
    });
  }

  test('sections stay readable when the dark class is applied', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/demo/venue', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(page.locator('html')).toHaveClass(/dark/);

    await expect(page.getByRole('heading', { name: 'A clear view of the space.' })).toBeVisible();
    await expect(page.getByText('Courts and prices')).toBeVisible();
    await expect(page.getByText('Policies')).toBeVisible();

    const overflow = await page.evaluate(
      () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
