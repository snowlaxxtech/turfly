import { test, expect } from '@playwright/test';

test.describe('public journeys (no credentials required)', () => {
  test('home renders owner-first hero and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your own turf booking website');
    await expect(page.getByRole('link', { name: /Get my turf online/i }).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /index/i);
    const menu = page.getByRole('button', { name: 'Open menu' });
    if (await menu.isVisible()) await menu.click();
    await expect(page.getByRole('link', { name: 'For venue owners' }).first()).toBeVisible();
  });

  test('parked marketplace routes redirect to the player guide', async ({ page }) => {
    test.slow();
    for (const path of ['/explore', '/turfs', '/sports', '/cities', '/sports/football-5']) {
      await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 90_000 });
      await expect(page, path).toHaveURL(/\/for-players$/);
      await expect(page.getByRole('heading', { level: 1 }), path).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
    }
  });

  test('sample venue preview is labelled and has no booking action', async ({ page }) => {
    await page.goto('/demo/venue');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Turfly Testing Arena');
    await expect(page.getByText('This is a design preview with placeholder data.')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i);
    await expect(page.getByText('bookings are disabled')).toBeVisible();
    await expect(page.getByText(/Reserve for/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Find a real venue' })).toBeVisible();
  });

  test('public information pages are reachable and readable', async ({ page }) => {
    test.slow();
    for (const path of ['/about', '/faq', '/for-players', '/contact', '/tools']) {
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    }
  });

  test('unknown venue is a designed 404', async ({ page }) => {
    const res = await page.goto('/t/this-venue-does-not-exist');
    expect(res?.status()).toBe(404);
    await expect(page.getByText('This page is off the pitch.')).toBeVisible();
  });

  test('explore route redirects to the player guide', async ({ page }) => {
    await page.goto('/explore?city=Chennai&sport=football-5');
    await expect(page).toHaveURL(/\/for-players$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('sport landing page redirects to the player guide', async ({ page }) => {
    await page.goto('/sports/football-5');
    await expect(page).toHaveURL(/\/for-players$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('auth pages show real forms and recovery flow', async ({ page }) => {
    test.slow();
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await page.goto('/auth/forgot-password');
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  });

  test('owner signup requires reading the owner terms before the form appears', async ({ page }) => {
    await page.goto('/owner/signup');
    await expect(page.getByRole('heading', { name: /get your venue online/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /owner terms of service/i })).toBeVisible();
    await expect(page.getByLabel('Full name')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /accept owner terms/i })).toHaveCount(0);

    const terms = page.getByRole('region', { name: /owner terms of service, scroll to the end/i });
    await terms.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
      element.dispatchEvent(new Event('scroll', { bubbles: true }));
    });

    const accept = page.getByRole('button', { name: /accept owner terms/i });
    await expect(accept).toBeVisible();
    await accept.click();

    await expect(page.getByLabel('Full name')).toBeVisible();
    await expect(page.getByLabel('Work email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create owner account' })).toBeVisible();
    await expect(page.getByText(/Mobile verification is required before publishing/)).toBeVisible();
  });

  test('owner onboarding is protected', async ({ page }) => {
    await page.goto('/owner/onboarding');
    await expect(page).toHaveURL(/\/owner\/login/);
  });

  test('protected owner route redirects to owner login', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await expect(page).toHaveURL(/\/owner\/login/);
  });

  test('protected platform admin route requires authentication', async ({ page }) => {
    await page.goto('/platform-admin/overview');
    await expect(page).toHaveURL(/\/owner\/login/);
  });

  test('cookie preferences save and survive reload', async ({ page, context }) => {
    await context.clearCookies();
    await page.goto('/cookies', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Cookies, storage and your choices' })).toBeVisible();
    const analytics = page.getByRole('checkbox').first();
    await expect(analytics).toBeEnabled();
    await analytics.check();
    await page.getByRole('button', { name: 'Save choices' }).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect.poll(async () => (await context.cookies()).some((cookie) => cookie.name === 'tf_consent')).toBe(true);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('checkbox').first()).toBeEnabled();
    await expect(page.getByRole('checkbox').first()).toBeChecked();
  });

  test('theme toggle switches to dark mode', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Change theme' }).click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('guest pass lookup is public', async ({ page }) => {
    await page.goto('/booking/lookup');
    await expect(page.getByRole('heading', { name: 'Find your booking pass' })).toBeVisible();
  });
});

test.describe('authenticated journeys (need E2E customer credentials)', () => {
  test.skip(!process.env.E2E_CUSTOMER_EMAIL || !process.env.E2E_CUSTOMER_PASSWORD, 'E2E_CUSTOMER_EMAIL/PASSWORD not configured');

  test('customer can log in and reach the account dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.E2E_CUSTOMER_EMAIL!);
    await page.getByLabel('Password').fill(process.env.E2E_CUSTOMER_PASSWORD!);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hi,');
  });
});

test.describe('owner journeys (need E2E owner credentials)', () => {
  test.skip(!process.env.E2E_OWNER_EMAIL || !process.env.E2E_OWNER_PASSWORD, 'E2E_OWNER_EMAIL/PASSWORD not configured');

  test('owner reaches the venue workspace', async ({ page }) => {
    await page.goto('/owner/login');
    await page.getByLabel('Email').fill(process.env.E2E_OWNER_EMAIL!);
    await page.getByLabel('Password').fill(process.env.E2E_OWNER_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/owner\/dashboard/);
  });
});

test('explore map route redirects to the player guide', async ({ page }) => {
  await page.goto('/explore?view=map');
  await expect(page).toHaveURL(/\/for-players$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
});

test('mobile OTP page is honest when the provider is not configured', async ({ page }) => {
  await page.goto('/auth/otp');
  await expect(page.getByRole('heading', { name: 'Mobile sign-in' })).toBeVisible();
  await expect(page.getByText(/Phone OTP is disabled|OTP delivery depends/)).toBeVisible();
});

test('SEO and LLM discovery endpoints are machine-readable', async ({ request }) => {
  test.slow();
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain('<sitemapindex');

  const staticSitemap = await request.get('/sitemaps/main.xml');
  expect(staticSitemap.status()).toBe(200);
  const staticSitemapText = await staticSitemap.text();
  expect(staticSitemapText).toContain('<urlset');
  expect(staticSitemapText).not.toContain('/demo/venue');
  expect(staticSitemapText).toContain('/about');
  expect(staticSitemapText).toContain('/faq');
  expect(staticSitemapText).toContain('/for-owners');
  expect(staticSitemapText).not.toContain('/explore');
  expect(staticSitemapText).not.toContain('/cities');
  expect(staticSitemapText).toContain('/contact');
  expect(staticSitemapText).toContain('/tools');

  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Sitemap:');

  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain('# Turfly');
  expect(await llms.text()).toContain('Published venues');
});