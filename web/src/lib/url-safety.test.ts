import { describe, expect, it } from 'vitest';
import {
  isSafePublicImageUrl,
  safeExternalUrl,
  safeGoogleMapsUrl,
  safeRedirectPath,
  safeSocialUrl,
} from './url-safety';

describe('external URL safety', () => {
  it('accepts only credential-free HTTPS public URLs', () => {
    expect(safeExternalUrl('https://example.com/path?q=1')).toBe('https://example.com/path?q=1');
    expect(safeExternalUrl('http://example.com')).toBeNull();
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalUrl('https://user:pass@example.com')).toBeNull();
    expect(safeExternalUrl('https://example.com:8443')).toBeNull();
    expect(safeExternalUrl('https://localhost/path')).toBeNull();
    expect(safeExternalUrl('https://127.0.0.1/path')).toBeNull();
    expect(safeExternalUrl('https://169.254.169.254/latest/meta-data')).toBeNull();
    expect(safeExternalUrl('https://10.1.1.1/path')).toBeNull();
  });

  it('allows only Google Maps hosts for map links', () => {
    expect(safeGoogleMapsUrl('https://maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc');
    expect(safeGoogleMapsUrl('https://www.google.com/maps/place/x')).toBe('https://www.google.com/maps/place/x');
    expect(safeGoogleMapsUrl('https://maps.google.co.in/place/x')).toBe('https://maps.google.co.in/place/x');
    expect(safeGoogleMapsUrl('https://example.com/maps')).toBeNull();
    expect(safeGoogleMapsUrl('https://google.com.evil.example/maps')).toBeNull();
    expect(safeGoogleMapsUrl('javascript:alert(1)')).toBeNull();
  });

  it('allows only known social networks', () => {
    expect(safeSocialUrl('https://instagram.com/venue')).toBe('https://instagram.com/venue');
    expect(safeSocialUrl('https://www.facebook.com/venue')).toBe('https://www.facebook.com/venue');
    expect(safeSocialUrl('https://youtu.be/abc')).toBe('https://youtu.be/abc');
    expect(safeSocialUrl('https://example.com/profile')).toBeNull();
    expect(safeSocialUrl('https://instagram.com.evil.example/venue')).toBeNull();
  });

  it('allows only approved image hosts and blocks private/metadata targets', () => {
    expect(isSafePublicImageUrl('https://abc.supabase.co/storage/v1/object/public/venue-images/x.jpg')).toBe(true);
    expect(isSafePublicImageUrl('https://images.unsplash.com/photo-1')).toBe(true);
    expect(isSafePublicImageUrl('https://res.cloudinary.com/demo/image/upload/x.jpg')).toBe(true);
    expect(isSafePublicImageUrl('https://evil.example/x.jpg')).toBe(false);
    expect(isSafePublicImageUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafePublicImageUrl('https://127.0.0.1/x.jpg')).toBe(false);
    expect(isSafePublicImageUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('safeRedirectPath', () => {
  it('keeps same-origin absolute paths', () => {
    expect(safeRedirectPath('/owner/dashboard')).toBe('/owner/dashboard');
    expect(safeRedirectPath('/owner/venues/1?tab=bookings#top')).toBe('/owner/venues/1?tab=bookings#top');
    expect(safeRedirectPath('https://evil.example')).toBe('/');
    expect(safeRedirectPath('//evil.example')).toBe('/');
    expect(safeRedirectPath('/\\evil.example')).toBe('/');
    expect(safeRedirectPath('/%5cevil.example')).toBe('/');
    expect(safeRedirectPath('/%2f%2fevil.example')).toBe('/');
    expect(safeRedirectPath('javascript:alert(1)')).toBe('/');
    expect(safeRedirectPath('')).toBe('/');
  });
});
