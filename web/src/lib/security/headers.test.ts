import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, buildSecurityHeaders } from './headers.js';

function asMap(headers: { key: string; value: string }[]) {
  return new Map(headers.map((header) => [header.key, header.value]));
}

describe('security headers', () => {
  const production = asMap(
    buildSecurityHeaders({
      NODE_ENV: 'production',
      NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
    })
  );

  const development = asMap(
    buildSecurityHeaders({
      NODE_ENV: 'development',
      NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
    })
  );

  it('sets the required browser hardening headers', () => {
    expect(production.get('X-Content-Type-Options')).toBe('nosniff');
    expect(production.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(production.get('X-Frame-Options')).toBe('DENY');
    expect(production.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(production.get('Cross-Origin-Resource-Policy')).toBe('same-site');
    expect(production.get('Permissions-Policy')).toContain('camera=(self)');
    expect(production.get('Permissions-Policy')).toContain('microphone=()');
  });

  it('enables HSTS only in production', () => {
    expect(production.get('Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains; preload'
    );
    expect(development.has('Strict-Transport-Security')).toBe(false);
  });

  it('ships an enforced Content-Security-Policy with per-request nonces and no unsafe-inline in script-src', () => {
    const nonceHeaders = asMap(
      buildSecurityHeaders(
        {
          NODE_ENV: 'production',
          NEXT_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        },
        { nonce: 'testNonceValue1234567890' }
      )
    );
    expect(nonceHeaders.has('Content-Security-Policy-Report-Only')).toBe(false);
    const csp = nonceHeaders.get('Content-Security-Policy') || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'nonce-testNonceValue1234567890' 'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain('https://demo.supabase.co');
    expect(csp).toContain('wss://demo.supabase.co');
    expect(csp).toContain('https://checkout.razorpay.com');
    expect(csp).toContain('https://mercury.phonepe.com');
    expect(csp).toContain('https://www.clarity.ms');
    expect(csp).toContain('https://scripts.clarity.ms');
    expect(csp).toContain('https://*.clarity.ms');
    expect(csp).toContain('https://images.unsplash.com');
    expect(csp).toContain('https://*.tile.openstreetmap.org');
    expect(csp).toContain('https://tiles.openfreemap.org');
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('keeps dev HMR working and never ships unsafe-eval in production', () => {
    const csp = development.get('Content-Security-Policy') || '';
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain('ws:');
    expect(csp).not.toContain('upgrade-insecure-requests');
    expect(production.get('Content-Security-Policy')).not.toContain("'unsafe-eval'");
    expect(production.get('Content-Security-Policy')).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('does not accept directive injection through CSP_REPORT_URI', () => {
    const csp = buildContentSecurityPolicy({
      NODE_ENV: 'production',
      CSP_REPORT_URI: 'https://reports.example/csp; script-src *',
    });
    expect(csp).not.toContain('script-src *');
    expect(csp).not.toContain('report-uri');
  });
});
