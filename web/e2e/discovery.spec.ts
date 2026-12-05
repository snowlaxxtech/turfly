import { test, expect } from '@playwright/test';
import { firstPublicVenue } from './helpers/venue';

function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.byteLength < 24 || buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test.describe('PWA and discovery metadata', () => {
  test('favicon, apple touch icon and manifest icons are real files', async ({ request }) => {
    const favicon = await request.get('/favicon.ico');
    expect(favicon.status()).toBe(200);
    expect(favicon.headers()['content-type']).toMatch(/icon/);
    expect((await favicon.body()).byteLength).toBeGreaterThan(0);

    const apple = await request.get('/icons/apple-touch-icon.png');
    expect(apple.status()).toBe(200);
    expect(apple.headers()['content-type']).toContain('image/png');
    const applePng = pngDimensions(await apple.body());
    expect(applePng).toEqual({ width: 180, height: 180 });

    const manifestResponse = await request.get('/manifest.webmanifest');
    expect(manifestResponse.status()).toBe(200);
    expect(manifestResponse.headers()['content-type']).toContain('manifest');

    const manifest = await manifestResponse.json();
    expect(manifest.name).toBe('Turfly');
    expect(manifest.short_name).toBe('Turfly');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#002619');
    expect(manifest.background_color).toBe('#F5F2EA');
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
    expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose?.includes('maskable'))).toBe(true);

    for (const icon of manifest.icons as Array<{ src: string; sizes: string; type: string }>) {
      const response = await request.get(icon.src);
      expect(response.status(), `manifest icon ${icon.src}`).toBe(200);
      expect(response.headers()['content-type'], `manifest icon ${icon.src}`).toContain('image/png');
      const png = pngDimensions(await response.body());
      expect(png, `manifest icon ${icon.src} should be a valid PNG`).not.toBeNull();
      expect(`${png!.width}x${png!.height}`, `declared size for ${icon.src}`).toBe(icon.sizes);
    }
  });

  test('document head advertises the manifest and icons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /\/manifest\.webmanifest$/);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      /\/icons\/apple-touch-icon\.png$/
    );
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href', /favicon/);
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', '#002619');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /width=device-width/);
  });

  test('sitemap index, static sitemap and venue sitemap stay consistent', async ({ request }) => {
    const venue = await firstPublicVenue(request);

    const indexResponse = await request.get('/sitemap.xml');
    expect(indexResponse.status()).toBe(200);
    expect(indexResponse.headers()['content-type']).toContain('xml');
    const index = await indexResponse.text();
    expect(index).toContain('<sitemapindex');
    expect(index).toMatch(/\/sitemaps\/main\.xml/);
    expect(index).toMatch(/\/sitemaps\/venues\/1\.xml/);

    const staticResponse = await request.get('/sitemaps/main.xml');
    expect(staticResponse.status()).toBe(200);
    const staticMap = await staticResponse.text();
    expect(staticMap).toContain('<urlset');
    for (const path of [
      '/for-owners',
      '/about',
      '/faq',
      '/how-it-works',
      '/tools',
      '/contact',
      '/privacy',
      '/terms',
      '/refund',
      '/grievance',
    ]) {
      expect(staticMap, `static sitemap should include ${path}`).toContain(path);
    }
    expect(staticMap).not.toContain('/demo/venue');
    expect(staticMap).not.toContain('/owner');
    expect(staticMap).not.toContain('/account');
    expect(staticMap).not.toContain('/explore');
    expect(staticMap).not.toContain('/turfs');
    expect(staticMap).not.toContain('/sports');
    expect(staticMap).not.toContain('/cities');

    const venueResponse = await request.get('/sitemaps/venues/1.xml');
    expect(venueResponse.status()).toBe(200);
    const venueMap = await venueResponse.text();
    expect(venueMap).toContain('<urlset');
    if (venue) {
      expect(venueMap).toContain(`/t/${venue.slug}`);
    }
  });

  test('robots.txt protects private routes and points at discovery files', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const robots = await response.text();
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Sitemap:');
    expect(robots).toContain('/sitemap.xml');
    for (const prefix of ['/owner', '/account', '/api', '/booking', '/platform-admin', '/tenant-admin', '/staff', '/auth']) {
      expect(robots, `robots should disallow ${prefix}`).toContain(`Disallow: ${prefix}`);
    }
    for (const crawler of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
      expect(robots, `robots should name ${crawler}`).toContain(`User-agent: ${crawler}`);
    }
    expect(robots).toMatch(/\/demo\/venue[^\n]*noindex/i);
  });

  test('llms.txt and llms-full.txt describe public content and keep demo out of listings', async ({ request }) => {
    const venue = await firstPublicVenue(request);

    const llmsResponse = await request.get('/llms.txt');
    expect(llmsResponse.status()).toBe(200);
    expect(llmsResponse.headers()['content-type']).toContain('text/plain');
    const llms = await llmsResponse.text();
    expect(llms).toContain('# Turfly');
    expect(llms).toContain('## Published venues');
    expect(llms).toContain('/demo/venue is a noindex design sample');
    if (venue) {
      expect(llms).toContain(`/t/${venue.slug}`);
    }

    const fullResponse = await request.get('/llms-full.txt');
    expect(fullResponse.status()).toBe(200);
    const full = await fullResponse.text();
    expect(full).toContain('# Turfly - full public index');
    expect(full).toContain('## Company');
    expect(full).toContain('## Private routes');
  });

  test('demo venue is noindex and cannot start a booking', async ({ page }) => {
    const slotRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/slots')) slotRequests.push(request.url());
    });

    await page.goto('/demo/venue');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /nofollow/i);
    await expect(page.getByText('This is a design preview with placeholder data.')).toBeVisible();
    await expect(page.getByText(/bookings are disabled/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Find a real venue' })).toBeVisible();

    await expect(page.locator('#book')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Book a slot' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Reserve for/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Book a slot$/ })).toHaveCount(0);

    await page.waitForTimeout(600);
    expect(slotRequests, 'demo page must not request live availability').toEqual([]);
  });
});
