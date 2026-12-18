import { describe, expect, it } from 'vitest';
import { buildVenueMediaKey, isR2Configured, resolveR2Config } from './r2';
import {
  buildFreeGoogleMapsEmbedUrl,
  isSafePublicImageUrl,
  safeGoogleMapsEmbedUrl,
} from '@/lib/url-safety';
import { buildContentSecurityPolicy } from '@/lib/security/headers.js';

describe('Cloudflare R2 storage & media safety', () => {
  it('detects when R2 env config is complete vs missing', () => {
    expect(isR2Configured({} as NodeJS.ProcessEnv)).toBe(false);
    const fullEnv = {
      R2_ACCOUNT_ID: 'acc123456',
      R2_ACCESS_KEY_ID: 'key_id_test',
      R2_SECRET_ACCESS_KEY: 'secret_test',
      R2_BUCKET_NAME: 'bookturfly-media',
      NEXT_PUBLIC_R2_PUBLIC_URL: 'https://media.bookturfly.in/',
    } as unknown as NodeJS.ProcessEnv;

    expect(isR2Configured(fullEnv)).toBe(true);
    const resolved = resolveR2Config(fullEnv);
    expect(resolved?.publicBaseUrl).toBe('https://media.bookturfly.in');
    expect(resolved?.bucketName).toBe('bookturfly-media');
  });

  it('rejects insecure HTTP public URLs for R2', () => {
    const httpEnv = {
      R2_ACCOUNT_ID: 'acc123',
      R2_ACCESS_KEY_ID: 'key_id',
      R2_SECRET_ACCESS_KEY: 'secret',
      R2_BUCKET_NAME: 'bookturfly-media',
      NEXT_PUBLIC_R2_PUBLIC_URL: 'http://media.bookturfly.in',
    } as unknown as NodeJS.ProcessEnv;
    expect(isR2Configured(httpEnv)).toBe(false);
  });

  it('builds venue-scoped WebP object keys', () => {
    const key = buildVenueMediaKey({
      venueId: '11111111-1111-4111-8111-111111111111',
      kind: 'panorama',
      contentType: 'image/webp',
      now: 1700000000000,
      suffix: 'abcd1234',
    });
    expect(key).toBe('venues/11111111-1111-4111-8111-111111111111/panorama-1700000000000-abcd1234.webp');
  });

  it('allows Cloudflare R2 and media.bookturfly.in image URLs while blocking SSRF/private URLs', () => {
    expect(isSafePublicImageUrl('https://pub-1234abcd.r2.dev/venues/v1/gallery-1.webp')).toBe(true);
    expect(isSafePublicImageUrl('https://media.bookturfly.in/venues/v1/panorama-1.webp')).toBe(true);
    expect(isSafePublicImageUrl('http://media.bookturfly.in/venues/v1/gallery.webp')).toBe(false);
    expect(isSafePublicImageUrl('https://127.0.0.1/internal.webp')).toBe(false);
    expect(isSafePublicImageUrl('https://evil.example.com/photo.webp')).toBe(false);
  });

  it('validates Google Maps embed URLs and safely extracts src from pasted iframe HTML', () => {
    const direct = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3';
    expect(safeGoogleMapsEmbedUrl(direct)).toBe(direct);

    const snippet =
      '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>';
    expect(safeGoogleMapsEmbedUrl(snippet)).toBe('https://www.google.com/maps/embed?pb=!1m18!1m12');

    expect(safeGoogleMapsEmbedUrl('<iframe src="https://evil.example/embed"></iframe>')).toBeNull();
    expect(safeGoogleMapsEmbedUrl('javascript:alert(1)')).toBeNull();
    expect(safeGoogleMapsEmbedUrl('https://www.google.com/search?q=turf')).toBeNull();
  });

  it('builds zero-API-cost Google Maps embeds from coordinates or venue address queries', () => {
    expect(buildFreeGoogleMapsEmbedUrl({ lat: 19.2813, lng: 73.0483 })).toBe(
      'https://maps.google.com/maps?q=19.2813,73.0483&z=16&output=embed',
    );
    expect(buildFreeGoogleMapsEmbedUrl({ query: 'Greenlane Turf, Thane' })).toBe(
      'https://maps.google.com/maps?q=Greenlane%20Turf%2C%20Thane&z=15&output=embed',
    );
  });

  it('includes Cloudflare R2 and Google Maps origins in CSP headers', () => {
    const csp = buildContentSecurityPolicy({
      NODE_ENV: 'production',
      NEXT_PUBLIC_R2_PUBLIC_URL: 'https://cdn.example-turf.in',
    });
    expect(csp).toContain('https://*.r2.dev');
    expect(csp).toContain('https://media.bookturfly.in');
    expect(csp).toContain('https://*.r2.cloudflarestorage.com');
    expect(csp).toContain('https://cdn.example-turf.in');
    expect(csp).toContain(
      'frame-src https://api.razorpay.com https://checkout.razorpay.com https://mercury.phonepe.com https://mercury-uat.phonepe.com https://*.phonepe.com https://www.google.com https://maps.google.com'
    );
  });
});
