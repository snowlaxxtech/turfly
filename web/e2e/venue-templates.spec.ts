import { test, expect, type Page } from '@playwright/test';
import { CONSENT_COOKIE, createConsent, serializeConsent } from '../src/lib/consent/types';
import {
  QA_COLOR_SCHEMES,
  QA_TEMPLATES,
  QA_VIEWPORT_WIDTHS,
  qaBaselineName,
  qaTemplateUrls,
  type QaColorScheme,
} from './helpers/visual-contract';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const previewName = 'Sample turf website preview';

async function setPreviewScheme(page: Page, scheme: QaColorScheme) {
  const toggle = page.getByRole('button', { name: /Show (light|dark) preview/ });
  const expectedLabel = scheme === 'dark' ? 'Show light preview' : 'Show dark preview';

  await expect(async () => {
    const label = await toggle.getAttribute('aria-label');
    if (label !== expectedLabel) await toggle.click();
    await expect(toggle).toHaveAttribute('aria-label', expectedLabel);
  }).toPass({ timeout: 15_000 });
}

test.describe('six-template marketing preview visual matrix', () => {
  test.beforeEach(async ({ context, isMobile }) => {
    test.skip(isMobile, 'The viewport matrix is explicit; run this spec once on the desktop project.');
    await context.addCookies([
      {
        name: CONSENT_COOKIE,
        value: serializeConsent(createConsent(false, false)),
        url: baseURL,
      },
    ]);
  });

  for (const template of QA_TEMPLATES) {
    test(`${template.id} matches light and dark baselines at 360, 390, 768 and 1280`, async ({ page }) => {
      test.slow();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/#templates', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);

      const section = page.locator('#templates');
      await section.scrollIntoViewIfNeeded();

      const templateButton = page
        .getByRole('button', { name: new RegExp(`^${template.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`) })
        .first();
      await expect(templateButton).toBeVisible();
      await expect(async () => {
        await templateButton.click();
        await expect(templateButton).toHaveAttribute('aria-pressed', 'true');
      }).toPass({ timeout: 15_000 });

      const preview = page.locator(`[aria-label="${previewName}"]`);
      await expect(preview).toBeVisible();
      await expect(preview.getByText(template.headline, { exact: false })).toBeVisible();
      await expect(preview.getByText('Powered by Turfly')).toBeVisible();
      await expect(page.getByText('Illustrative template preview. No real venue or customer data.')).toBeVisible();

      for (const width of QA_VIEWPORT_WIDTHS) {
        await page.setViewportSize({ width, height: 900 });

        for (const scheme of QA_COLOR_SCHEMES) {
          await setPreviewScheme(page, scheme);

          const overflow = await preview.evaluate((element) => element.scrollWidth - element.clientWidth);
          expect(overflow, `${template.id} ${scheme} overflows at ${width}px`).toBeLessThanOrEqual(1);

          await expect(preview).toHaveScreenshot(qaBaselineName(template.id, scheme, width), {
            animations: 'disabled',
            maxDiffPixelRatio: 0.02,
          });
        }
      }
    });
  }
});

const rendererUrls = qaTemplateUrls(process.env.E2E_VENUE_SITE_TEMPLATES);

test.describe('merged venue-site renderer six-template matrix (gated)', () => {
  test.skip(!rendererUrls, 'E2E_VENUE_SITE_TEMPLATES is not configured; phase2/render is not merged.');

  for (const template of QA_TEMPLATES) {
    test(`${template.id} renders the real venue-site template in light and dark`, async ({ page }) => {
      test.skip(
        !rendererUrls?.[template.id],
        `No renderer URL configured for template "${template.id}" in E2E_VENUE_SITE_TEMPLATES.`,
      );

      const urlTemplate = rendererUrls![template.id];
      test.skip(
        !urlTemplate.includes('{scheme}'),
        `Renderer URL for "${template.id}" must include a {scheme} placeholder for light and dark coverage.`,
      );

      test.slow();
      await page.emulateMedia({ reducedMotion: 'reduce' });

      for (const width of QA_VIEWPORT_WIDTHS) {
        await page.setViewportSize({ width, height: 900 });

        for (const scheme of QA_COLOR_SCHEMES) {
          const path = urlTemplate.replace(/\{scheme\}/g, scheme);
          const response = await page.goto(path, { waitUntil: 'networkidle' });
          expect(response?.status(), `${template.id} ${scheme} ${width}`).toBe(200);

          const main = page.locator('main');
          await expect(main).toBeVisible();
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow, `${template.id} ${scheme} ${width} horizontal overflow`).toBeLessThanOrEqual(1);

          const templateMarker = page.locator(`[data-venue-template="${template.id}"]`);
          if ((await templateMarker.count()) > 0) {
            await expect(templateMarker.first()).toBeVisible();
          }

          await expect(main).toHaveScreenshot(`renderer-${qaBaselineName(template.id, scheme, width)}`, {
            animations: 'disabled',
            maxDiffPixelRatio: 0.02,
          });
        }
      }
    });
  }
});
