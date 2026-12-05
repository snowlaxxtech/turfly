import { test, expect, type Page, type TestInfo } from '@playwright/test';

const ownerEmail = process.env.E2E_OWNER_EMAIL;
const ownerPassword = process.env.E2E_OWNER_PASSWORD;

function stepIndicator(page: Page) {
  return page.getByText(/Step\s+\d+\s+of\s+\d+/i).first();
}

async function currentStep(page: Page): Promise<number | null> {
  const text = await stepIndicator(page).textContent().catch(() => null);
  const match = text?.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
  if (!match) return null;
  return { step: Number(match[1]), total: Number(match[2]) }.total === 5
    ? Number(match[1])
    : null;
}

async function captureStep(page: Page, testInfo: TestInfo, step: number, width: number) {
  await page.setViewportSize({ width, height: 900 });
  const overflow = await page.evaluate(
    () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth,
  );
  expect(overflow, `onboarding step ${step} overflows at ${width}px`).toBeLessThanOrEqual(1);
  await page.screenshot({
    path: testInfo.outputPath(`onboarding-step-${step}-${width}.png`),
    fullPage: true,
    animations: 'disabled',
  });
}

test.describe('onboarding five-step flow', () => {
  test('onboarding is protected before authentication', async ({ page }) => {
    await page.goto('/owner/onboarding');
    await expect(page).toHaveURL(/\/owner\/login/);
  });

  test.describe('authenticated five-step wizard', () => {
    test.skip(!ownerEmail || !ownerPassword, 'E2E_OWNER_EMAIL and E2E_OWNER_PASSWORD are not configured.');

    test.beforeEach(async ({ page }) => {
      test.setTimeout(240_000);
      await page.goto('/owner/login');
      await page.getByLabel('Email').fill(ownerEmail!);
      await page.getByLabel('Password').fill(ownerPassword!);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(/\/owner\/dashboard/, { timeout: 30_000 });
      await page.goto('/owner/onboarding', { waitUntil: 'domcontentloaded' });
    });

    test('shows five steps and resumes the saved draft', async ({ page }, testInfo) => {
      const body = await page.locator('body').innerText();
      test.skip(/Step\s+\d+\s+of\s+8/i.test(body), 'The eight-step wizard is still deployed; phase4/flow is not merged.');

      await expect(stepIndicator(page)).toHaveText(/Step\s+1\s+of\s+5/i);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(body).not.toMatch(/Step\s+\d+\s+of\s+8/i);

      const draftStatus = page.getByText(/Draft (loaded|saved)/i);
      if ((await draftStatus.count()) > 0) {
        await expect(draftStatus.first()).toBeVisible();
      }

      const firstStep = await currentStep(page);
      expect(firstStep).toBe(1);
      await captureStep(page, testInfo, 1, 390);
      await captureStep(page, testInfo, 1, 1280);

      const continueButton = page
        .getByRole('button', { name: /Continue|Save and continue|Next step|Next/i })
        .last();
      if (await continueButton.isVisible().catch(() => false)) {
        await continueButton.click();
        await page.waitForTimeout(750);
      }

      const afterContinue = await currentStep(page);
      expect(afterContinue, 'five-step indicator must remain valid after Continue').not.toBeNull();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(stepIndicator(page)).toHaveText(new RegExp(`Step\\s+${afterContinue}\\s+of\\s+5`, 'i'));
    });

    test('walks the five-step draft as far as validation allows and captures each step', async ({ page }, testInfo) => {
      test.skip(process.env.E2E_ONBOARDING_DRAFT_READY !== '1', 'Set E2E_ONBOARDING_DRAFT_READY=1 with a filled test draft to walk all steps.');

      const body = await page.locator('body').innerText();
      test.skip(/Step\s+\d+\s+of\s+8/i.test(body), 'The eight-step wizard is still deployed; phase4/flow is not merged.');

      const visited = new Set<number>();
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const step = await currentStep(page);
        if (step === null) break;
        if (!visited.has(step)) {
          visited.add(step);
          await captureStep(page, testInfo, step, 390);
          await captureStep(page, testInfo, step, 1280);
        }
        if (step === 5) break;

        const continueButton = page
          .getByRole('button', { name: /Continue|Save and continue|Next step|Next/i })
          .last();
        if (!(await continueButton.isVisible().catch(() => false))) break;
        if (!(await continueButton.isEnabled().catch(() => false))) break;
        await continueButton.click();
        await page.waitForTimeout(500);
      }

      const walked = [...visited].sort((a, b) => a - b);
      expect(walked, 'walked steps should be contiguous from step 1').toEqual(
        walked.map((_, index) => index + 1),
      );
      expect(visited.size, 'the walk should at least capture step 1').toBeGreaterThanOrEqual(1);
    });
  });
});
