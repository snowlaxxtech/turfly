import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '../../middleware';

function request(
  url: string,
  init: { method?: string; headers?: Record<string, string> } = {}
) {
  return new NextRequest(url, {
    method: init.method,
    headers: init.headers,
  });
}

describe('middleware browser/API hardening', () => {
  beforeEach(() => {
    // Keep tests offline: middleware must not try to reach Supabase.
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('attaches a request id and hardening headers to page responses', async () => {
    const response = await middleware(
      request('http://localhost:3000/explore', { headers: { host: 'localhost:3000' } })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toMatch(/[A-Za-z0-9-]{8,}/);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    const csp = response.headers.get('content-security-policy') || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toMatch(/'nonce-[A-Za-z0-9_-]{16,}'/);
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(response.headers.get('content-security-policy-report-only')).toBeNull();
  });

  it('adds no-store to private owner/account/admin surfaces only', async () => {
    const privateResponse = await middleware(
      request('http://localhost:3000/account/bookings', {
        headers: { host: 'localhost:3000' },
      })
    );
    const publicResponse = await middleware(
      request('http://localhost:3000/explore', { headers: { host: 'localhost:3000' } })
    );

    expect(privateResponse.headers.get('cache-control')).toContain('no-store');
    expect(publicResponse.headers.get('cache-control')).toBeNull();
  });

  it('rejects malformed Host headers with a generic 400', async () => {
    const response = await middleware(
      request('http://localhost:3000/explore', {
        headers: { host: 'evil.example, evil.example' },
      })
    );

    expect(response.status).toBe(400);
    expect(await response.text()).toBe('Bad Request');
  });

  it('rejects cross-origin cookie-authenticated API mutations', async () => {
    const response = await middleware(
      request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          origin: 'https://evil.example',
          cookie: 'sb-access-token=abc',
        },
      })
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error.code).toBe('csrf_origin_mismatch');
    expect(body.request_id).toBe(response.headers.get('x-request-id'));
  });

  it('allows same-origin API mutations', async () => {
    const response = await middleware(
      request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          origin: 'http://localhost:3000',
          cookie: 'sb-access-token=abc',
        },
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
  });

  it('leaves webhook signatures to the webhook route', async () => {
    const response = await middleware(
      request('http://localhost:3000/api/v1/webhooks/razorpay', {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          origin: 'https://evil.example',
          cookie: 'sb-access-token=abc',
        },
      })
    );

    expect(response.status).toBe(200);
  });

  it('still rewrites tenant hosts onto /t/[slug] and sets the venue context', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'turfly.in');

    const response = await middleware(
      request('https://alpha.turfly.in/venues/alpha', {
        headers: { host: 'alpha.turfly.in' },
      })
    );

    expect(response.headers.get('x-middleware-rewrite')).toContain('/t/alpha/venues/alpha');
    expect(response.headers.get('x-middleware-request-x-turfly-venue-slug')).toBe('alpha');
  });

  it('preserves the reserved-subdomain root 404', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'turfly.in');

    const response = await middleware(
      request('https://www.turfly.in/', { headers: { host: 'www.turfly.in' } })
    );

    expect(response.status).toBe(404);
  });

  it('rejects unknown custom-domain hosts instead of serving the main site', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'turfly.in');

    const response = await middleware(
      request('https://evil.example/explore', { headers: { host: 'evil.example' } })
    );

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Not Found');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('adds noindex to staging and preview hosts', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'turfly.in');

    const staging = await middleware(
      request('https://staging.turfly.in/explore', { headers: { host: 'staging.turfly.in' } })
    );
    const preview = await middleware(
      request('https://turfly-git-main.vercel.app/explore', {
        headers: { host: 'turfly-git-main.vercel.app' },
      })
    );

    expect(staging.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(preview.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it('infers root domain from NEXT_PUBLIC_APP_URL so subdomains work without ROOT_DOMAIN', async () => {
    vi.stubEnv('ROOT_DOMAIN', '');
    vi.stubEnv('NEXT_PUBLIC_ROOT_DOMAIN', '');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');

    const response = await middleware(
      request('https://greenlane.bookturfly.in/', {
        headers: { host: 'greenlane.bookturfly.in' },
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('x-middleware-rewrite')).toContain('/t/greenlane');
    expect(response.headers.get('x-middleware-request-x-turfly-venue-slug')).toBe('greenlane');
  });

  it('allows payment, Truecaller, and webhook API routes on tenant subdomains without rewriting', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');

    const upiRes = await middleware(
      request('https://greenlane.bookturfly.in/api/payments/upi-intent', {
        method: 'POST',
        headers: {
          host: 'greenlane.bookturfly.in',
          origin: 'https://greenlane.bookturfly.in',
          cookie: 'sb-access-token=abc',
        },
      })
    );
    expect(upiRes.status).toBe(200);
    expect(upiRes.headers.get('x-middleware-rewrite')).toBeNull();

    const tcStartRes = await middleware(
      request('https://greenlane.bookturfly.in/api/verification/truecaller/start', {
        method: 'POST',
        headers: {
          host: 'greenlane.bookturfly.in',
          origin: 'https://greenlane.bookturfly.in',
        },
      })
    );
    expect(tcStartRes.status).toBe(200);
    expect(tcStartRes.headers.get('x-middleware-rewrite')).toBeNull();

    const tcCallbackRes = await middleware(
      request('https://bookturfly.in/auth/true-sdk', {
        method: 'POST',
        headers: {
          host: 'bookturfly.in',
          origin: 'https://api4.truecaller.com',
        },
      })
    );
    expect(tcCallbackRes.status).toBe(200);
    expect(tcCallbackRes.headers.get('x-middleware-rewrite')).toBeNull();

    const webhookRes = await middleware(
      request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          host: 'bookturfly.in',
          origin: 'https://api.razorpay.com',
        },
      })
    );
    expect(webhookRes.status).toBe(200);
  });

  it('does not rewrite Vercel Analytics or Speed Insights paths on tenant subdomains', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');

    const insightsRes = await middleware(
      request('https://greenlane.bookturfly.in/_vercel/insights/script.js', {
        headers: { host: 'greenlane.bookturfly.in' },
      })
    );
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.headers.get('x-middleware-rewrite')).toBeNull();

    const speedRes = await middleware(
      request('https://greenlane.bookturfly.in/_vercel/speed-insights/script.js', {
        headers: { host: 'greenlane.bookturfly.in' },
      })
    );
    expect(speedRes.status).toBe(200);
    expect(speedRes.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('serves / and /privacy with 200 OK (never redirecting) for anonymous and Googlebot visitors even when Supabase is configured', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'public-anon-key');

    for (const url of [
      'https://bookturfly.in/',
      'https://bookturfly.in/privacy',
      'https://bookturfly.in/terms',
      'https://www.bookturfly.in/privacy',
    ]) {
      const parsed = new URL(url);
      const res = await middleware(
        request(url, {
          headers: {
            host: parsed.host,
            'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          },
        })
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    }

    // Free owner tools must remain 100% public with zero login redirect.
    for (const toolUrl of [
      'https://bookturfly.in/tools',
      'https://bookturfly.in/tools/review-qr',
      'https://bookturfly.in/tools/whatsapp-slot-generator',
      'https://bookturfly.in/tools/turf-pricing-calculator',
    ]) {
      const toolRes = await middleware(
        request(toolUrl, {
          headers: { host: 'bookturfly.in' },
        })
      );
      expect(toolRes.status).toBe(200);
      expect(toolRes.headers.get('location')).toBeNull();
    }

    // Protected routes still redirect unauthenticated visitors and preserve query params.
    const protectedRes = await middleware(
      request('https://bookturfly.in/owner/onboarding?new=1', {
        headers: { host: 'bookturfly.in' },
      })
    );
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get('location')).toBe(
      'https://bookturfly.in/owner/login?next=%2Fowner%2Fonboarding%3Fnew%3D1'
    );

    const playerProtectedRes = await middleware(
      request('https://bookturfly.in/account/bookings?tab=upcoming', {
        headers: { host: 'bookturfly.in' },
      })
    );
    expect(playerProtectedRes.status).toBe(307);
    expect(playerProtectedRes.headers.get('location')).toBe(
      'https://bookturfly.in/login?next=%2Faccount%2Fbookings%3Ftab%3Dupcoming'
    );
  });

  it('never rewrites public fonts, scripts, or static assets on venue subdomains', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');

    for (const assetPath of [
      '/fonts/hanken-grotesk-latin.woff2',
      '/fonts/tinos-latin-400-italic.woff2',
      '/gtm-init.js',
      '/icons/icon-192.png',
    ]) {
      const res = await middleware(
        request(`https://vyan.bookturfly.in${assetPath}`, {
          headers: { host: 'vyan.bookturfly.in' },
        })
      );
      expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    }
  });
});
