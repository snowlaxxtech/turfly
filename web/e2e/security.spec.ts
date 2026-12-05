import { test, expect } from '@playwright/test';

test.describe('security boundaries (no credentials required)', () => {
  test('hardening headers are present on a public route', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);

    const headers = response.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy-report-only']).toContain("default-src 'self'");
  });

  test('analytics rejects PII-shaped properties before forwarding', async ({ request }) => {
    const response = await request.post('/api/events', {
      data: {
        event: 'venue_site_viewed',
        properties: { customer_phone: '+919876543210' },
      },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toMatchObject({
      error: { code: 'pii_detected' },
    });
  });

  test('booking API rejects an invalid body before touching the database', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { slug: 'not-a-booking' },
    });

    expect(response.status()).toBe(400);
  });

  test('booking API enforces exact 10-digit Indian mobile and valid email', async ({ request }) => {
    const basePayload = {
      slug: 'gamepoint-arena',
      court_id: '22222222-2222-4222-8222-222222222222',
      sport_slug: 'football-5',
      date: '2026-12-01',
      start_time: '18:00',
      duration_minutes: 60,
      customer_name: 'Arjun Kumar',
      team_size: 10,
      payment_method: 'pay_at_venue',
    };

    for (const badPhone of ['+91987654321', '+9198765432101', '+911234567890']) {
      const res = await request.post('/api/bookings', {
        data: { ...basePayload, customer_phone: badPhone, customer_email: 'arjun@example.com' },
      });
      expect(res.status(), badPhone).toBe(400);
    }

    const badEmailRes = await request.post('/api/bookings', {
      data: { ...basePayload, customer_phone: '+919876543210', customer_email: 'not-an-email' },
    });
    expect(badEmailRes.status()).toBe(400);

    const unauthBookingRes = await request.post('/api/bookings', {
      data: { ...basePayload, customer_phone: '+919876543210', customer_email: 'arjun@example.com' },
    });
    expect(unauthBookingRes.status()).toBe(401);
  });

  test('untrusted host header does not redirect auth callback off-origin', async ({ request }) => {
    const res = await request.get('/auth/callback?next=https://evil.example.com', {
      maxRedirects: 0,
    });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
    const location = res.headers()['location'] || '';
    expect(location).not.toContain('evil.example.com');
  });

  test('worker endpoint fails closed without a worker secret', async ({ request }) => {
    const response = await request.get('/api/jobs/worker');
    expect([401, 503]).toContain(response.status());
  });

  test('webhook endpoint rejects unsigned or unconfigured requests', async ({ request }) => {
    const response = await request.post('/api/webhooks/razorpay', { data: {} });
    expect([401, 501]).toContain(response.status());
  });

  test('readiness response does not disclose secrets or connection strings', async ({ request }) => {
    const response = await request.get('/api/ready');
    const text = await response.text();

    expect([200, 503]).toContain(response.status());
    expect(text).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(text).not.toContain('service_role');
    expect(text).not.toContain('postgresql://');
  });
});
