import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { CONSENT_COOKIE, createConsent, serializeConsent } from '../src/lib/consent/types';

test.describe('Phase 1 design system preview', () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([{
      name: CONSENT_COOKIE,
      value: serializeConsent(createConsent(false, false)),
      url: process.env.E2E_BASE_URL || 'http://localhost:3000',
    }]);
  });

  test('renders the token, type, logo and component preview', async ({ page }) => {
    await page.goto('/design', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Calm tools for matchday');
    await expect(page.getByText('Warm paper, quiet pitch')).toBeVisible();
    await expect(page.getByText('Primary / paper')).toBeVisible();
    await expect(page.getByText('Inverse / night')).toBeVisible();
    await expect(page.getByText('44px', { exact: true }).last()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i);
  });

  test('has no serious or critical WCAG A/AA violations', async ({ page }) => {
    await page.goto('/design', { waitUntil: 'networkidle' });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact || ''));
    expect(serious, serious.map((violation) => `${violation.id}: ${violation.help}`).join('\n')).toEqual([]);
  });

  test('mobile interactive controls meet the 44px target', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/design', { waitUntil: 'domcontentloaded' });
    const tooSmall = await page.locator('main button:visible, main a:visible, main [role="tab"]:visible').evaluateAll((elements) =>
      elements
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { label: element.getAttribute('aria-label') || element.textContent?.trim().slice(0, 40) || element.tagName, width: rect.width, height: rect.height };
        })
        .filter((item) => item.width > 0 && item.height > 0 && (item.width < 44 || item.height < 44))
    );
    expect(tooSmall, JSON.stringify(tooSmall, null, 2)).toEqual([]);
  });

  test('deferred toast host still receives toasts', async ({ page }) => {
    await page.goto('/design', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Show toast' }).click();
    await expect(page.getByText('Slot held for 10 minutes')).toBeVisible();
  });

  test('supports keyboard focus and dark mode', async ({ page }) => {
    await page.goto('/design', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Change theme' }).first().click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('[data-design-system="v2"]').first()).toBeVisible();
  });

  test('reduced motion leaves content visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Pick a slot')).toBeVisible();
    await expect(page.getByText('Hold the slot')).toBeVisible();
    await expect(page.getByText('Pay at the venue').last()).toBeVisible();
    expect(await page.getByText('Pick a slot').evaluate((element) => {
      let node = element.parentElement;
      while (node) {
        if (Number(getComputedStyle(node).opacity) < 1) return getComputedStyle(node).opacity;
        node = node.parentElement;
      }
      return '1';
    })).toBe('1');
  });

  test('visual baseline', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/design', { waitUntil: 'networkidle' });
    await page.locator('#motion').scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await expect(page).toHaveScreenshot('design-system.png', {
      fullPage: true,
      maxDiffPixelRatio: 0.02,
    });
    await expect(page.locator('#motion')).toHaveScreenshot('design-motion.png', {
      maxDiffPixelRatio: 0.02,
    });
  });
});
