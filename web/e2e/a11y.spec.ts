import { test, expect, type Page } from '@playwright/test';

const HEADING_PAGES = [
  '/',
  '/for-players',
  '/about',
  '/faq',
  '/contact',
  '/tools',
  '/how-it-works',
  '/for-owners',
  '/design',
  '/demo/venue',
  '/login',
  '/signup',
  '/booking/lookup',
];

const FORM_PAGES = [
  '/',
  '/login',
  '/signup',
  '/owner/signup',
  '/booking/lookup',
  '/tools/turf-pricing-calculator',
  '/tools/review-qr',
  '/design',
];

async function missingFieldNames(page: Page) {
  return page.evaluate(() => {
    const selector =
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea';
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter((field) => {
        if (field.getAttribute('aria-hidden') === 'true' || field.hidden || field.offsetParent === null) {
          return false;
        }
        if (field.getAttribute('aria-label') || field.getAttribute('aria-labelledby') || field.getAttribute('title')) {
          return false;
        }
        const id = field.getAttribute('id');
        if (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) return false;
        if (field.closest('label')) return false;
        return true;
      })
      .map((field) => ({
        tag: field.tagName.toLowerCase(),
        id: field.id || null,
        name: field.getAttribute('name'),
        placeholder: field.getAttribute('placeholder'),
      }));
  });
}

test.describe('accessibility checks (Playwright, no axe)', () => {
  test('every public page has one visible h1 and non-empty headings', async ({ page }) => {
    test.setTimeout(240_000);
    for (const path of HEADING_PAGES) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1, `${path} should have exactly one h1`).toHaveCount(1);
      await expect(h1, `${path} h1 should be visible`).toBeVisible();

      const emptyHeadings = await page.evaluate(() =>
        Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'))
          .filter((heading) => !(heading.textContent || '').trim())
          .map((heading) => heading.tagName.toLowerCase())
      );
      expect(emptyHeadings, `${path} headings should have text`).toEqual([]);
    }
  });

  test('visible form controls have labels or accessible names', async ({ page }) => {
    test.slow();
    for (const path of FORM_PAGES) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const missing = await missingFieldNames(page);
      expect(missing, `${path} has unlabelled form controls`).toEqual([]);
    }
  });

  test('images keep an alt attribute (empty is allowed for decorative art)', async ({ page }) => {
    test.slow();
    for (const path of ['/', '/demo/venue', '/for-players', '/about']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const missing = await page.evaluate(() =>
        Array.from(document.querySelectorAll('img'))
          .filter((image) => !image.hasAttribute('alt'))
          .map((image) => image.getAttribute('src'))
      );
      expect(missing, `${path} images without alt`).toEqual([]);
    }
  });

  test('keyboard focus is visible across the public header', async ({ page }) => {
    await page.goto('/');
    const visited: Array<{ tag: string; name: string; indicator: boolean }> = [];

    for (let attempt = 0; attempt < 14 && visited.length < 8; attempt += 1) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element || element === document.body) return null;
        // Next.js dev tools inject a portal that can take focus; it is not app UI.
        if (element.closest('nextjs-portal')) return null;
        const style = window.getComputedStyle(element);
        const hasOutline = style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0;
        const hasRing = style.boxShadow !== 'none' && style.boxShadow !== '';
        const label = element.closest('label');
        const labelRing = label ? window.getComputedStyle(label).boxShadow !== 'none' : false;
        return {
          tag: element.tagName.toLowerCase(),
          name:
            element.getAttribute('aria-label') ||
            element.textContent?.replace(/\s+/g, ' ').trim().slice(0, 48) ||
            element.getAttribute('href') ||
            '',
          indicator: hasOutline || hasRing || labelRing,
        };
      });
      if (!focused) continue;
      visited.push(focused);
      expect(focused.indicator, `${focused.tag} "${focused.name}" needs a visible focus indicator`).toBe(true);
    }

    expect(visited.length, 'Tab should reach several controls').toBeGreaterThanOrEqual(4);
    expect(visited.some((item) => item.tag === 'a' || item.tag === 'button')).toBe(true);
  });

  test('theme menu opens and closes with the keyboard', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Change theme' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Dark' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'Dark' })).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('reduced motion disables smooth scrolling and long transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const motion = await page.evaluate(() => {
      const html = getComputedStyle(document.documentElement);
      const reveal =
        document.querySelector('.reveal-anim') ||
        document.querySelector('[class*="transition"]');
      const revealStyle = reveal ? getComputedStyle(reveal) : null;
      const animated = Array.from(document.querySelectorAll<HTMLElement>('[class*="motion-safe"]'))
        .map((element) => getComputedStyle(element).animationName);
      return {
        scrollBehavior: html.scrollBehavior,
        transitionDuration: revealStyle?.transitionDuration || null,
        animationDuration: revealStyle?.animationDuration || null,
        motionSafeAnimations: animated,
      };
    });

    expect(motion.scrollBehavior).toBe('auto');
    expect(motion.transitionDuration, 'Reveal transition should be shortened').not.toBeNull();
    const duration = motion.transitionDuration!.endsWith('ms')
      ? Number.parseFloat(motion.transitionDuration!)
      : Number.parseFloat(motion.transitionDuration!) * 1000;
    expect(duration).toBeLessThanOrEqual(1);
    expect(motion.motionSafeAnimations.every((name) => name === 'none')).toBe(true);
  });
});

test.describe('mobile keyboard navigation @ 390px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('menu opens with Enter and closes with Escape', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('link', { name: 'For venue owners' }).last()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
});