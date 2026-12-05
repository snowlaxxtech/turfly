import { describe, expect, it } from 'vitest';
import {
  buildReviewMessage,
  buildWhatsAppUrl,
  maskPhone,
  normalizePhoneE164,
  resolveReviewUrl,
  validateGoogleReviewUrl,
  validatePlaceId,
} from './reviews';

describe('Google review URL validation', () => {
  it('accepts only HTTPS Google-owned review hosts', () => {
    expect(validateGoogleReviewUrl('https://g.page/r/abc/review').ok).toBe(true);
    expect(validateGoogleReviewUrl('https://search.google.com/local/writereview?placeid=ChIJabc').ok).toBe(true);
    expect(validateGoogleReviewUrl('https://maps.app.goo.gl/abc').ok).toBe(true);
    expect(validateGoogleReviewUrl('http://g.page/r/abc/review').ok).toBe(false);
    expect(validateGoogleReviewUrl('https://evil.example/review').ok).toBe(false);
    expect(validateGoogleReviewUrl('https://google.com.evil.example/review').ok).toBe(false);
    expect(validateGoogleReviewUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateGoogleReviewUrl('data:text/html,<script>alert(1)</script>').ok).toBe(false);
  });

  it('builds a writereview URL from a Place ID and rejects invalid IDs', () => {
    expect(validatePlaceId('ChIJN1t_tDeuEmsRUsoyG83frY4').ok).toBe(true);
    expect(validatePlaceId('../etc/passwd').ok).toBe(false);
    expect(resolveReviewUrl({ placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4' }).url).toContain('writereview?placeid=ChIJ');
  });
});

describe('review messaging and WhatsApp links', () => {
  it('normalizes Indian and international numbers', () => {
    expect(normalizePhoneE164('98765 43210')).toBe('+919876543210');
    expect(normalizePhoneE164('09876543210')).toBe('+919876543210');
    expect(normalizePhoneE164('+91 98765 43210')).toBe('+919876543210');
    expect(normalizePhoneE164('+1 415 555 2671')).toBe('+14155552671');
    expect(normalizePhoneE164('123')).toBeNull();
  });

  it('masks phone numbers for the inbox', () => {
    expect(maskPhone('+919876543210')).toBe('+91 ••••• 3210');
  });

  it('fills variables, strips control characters and encodes the wa.me URL', () => {
    const message = buildReviewMessage('en', {
      customerName: 'Rahul\u0000 Sharma',
      venueName: 'Turf & Co',
      sport: 'football',
      resourceName: 'Court 1',
      date: 'Today',
      reviewUrl: 'https://g.page/r/abc/review',
    });
    expect(message).toContain('Hi Rahul');
    expect(message).toContain('https://g.page/r/abc/review');
    expect(message).not.toContain('\u0000');
    const url = buildWhatsAppUrl('+919876543210', message);
    expect(url).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(url).toContain(encodeURIComponent('https://g.page/r/abc/review'));
  });

  it('does not create a WhatsApp link for an invalid number', () => {
    expect(buildWhatsAppUrl('123', 'hello')).toBeNull();
  });
});
