import { describe, it, expect } from 'vitest';
import {
  buildTruecallerDeepLink,
  fetchTruecallerVerifiedProfile,
  getTruecallerConfig,
  isAllowedTruecallerEndpoint,
  TruecallerVerificationAdapter,
} from './truecaller';
import { sendBookingConfirmationEmail } from '@/lib/notifications/transactional';

describe('Truecaller SDK & Resend transactional email integration', () => {
  it('builds a valid Truecaller Web SDK deep link with partnerKey and requestNonce', () => {
    const cfg = getTruecallerConfig({
      TRUECALLER_APP_KEY: 'tc_app_key_test_123456',
      TRUECALLER_CALLBACK_URL: 'https://bookturfly.in/auth/true-sdk',
      NEXT_PUBLIC_APP_URL: 'https://bookturfly.in',
    });
    expect(cfg.configured).toBe(true);
    const link = buildTruecallerDeepLink({ requestNonce: 'abcdef1234567890', config: cfg });
    expect(link.startsWith('truecallersdk://truesdk/web_verify?')).toBe(true);
    expect(link).toContain('partnerKey=tc_app_key_test_123456');
    expect(link).toContain('requestNonce=abcdef1234567890');
    expect(link).toContain('partnerName=BookTurfly');
  });

  it('strictly blocks SSRF endpoints outside *.truecaller.com HTTPS hosts', () => {
    expect(isAllowedTruecallerEndpoint('https://profile4-noneu.truecaller.com/v1/default')).toBe(true);
    expect(isAllowedTruecallerEndpoint('https://profile4.truecaller.com/v1/default')).toBe(true);
    expect(isAllowedTruecallerEndpoint('http://profile4.truecaller.com/v1/default')).toBe(false);
    expect(isAllowedTruecallerEndpoint('https://truecaller.com.evil.test/v1/default')).toBe(false);
    expect(isAllowedTruecallerEndpoint('http://127.0.0.1:3000/internal')).toBe(false);
  });

  it('normalizes verified Indian phone number from Truecaller profile response', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          phoneNumbers: ['919876543210'],
          name: { first: 'Sai', last: 'Vamshi' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )) as unknown as typeof fetch;

    const result = await fetchTruecallerVerifiedProfile(
      'https://profile4-noneu.truecaller.com/v1/default',
      'valid_access_token_xyz',
      mockFetch
    );
    expect(result.ok).toBe(true);
    expect(result.phone).toBe('+919876543210');
    expect(result.firstName).toBe('Sai');
  });

  it('implements the pluggable PhoneVerificationProvider interface cleanly', async () => {
    const adapter = new TruecallerVerificationAdapter({
      TRUECALLER_APP_KEY: 'tc_app_key_test_123456',
      TRUECALLER_CALLBACK_URL: 'https://bookturfly.in/auth/true-sdk',
    });
    expect(adapter.name).toBe('truecaller');
    expect(adapter.configured).toBe(true);
    const alt = await adapter.startAlternativeVerification({ phone: '+919876543210' });
    expect(alt.ok).toBe(true);
    expect(alt.provider).toBe('truecaller');
  });

  it('returns honest unconfigured result for Resend email when RESEND_API_KEY is unset', async () => {
    const res = await sendBookingConfirmationEmail({
      to: 'player@example.com',
      customerName: 'Arjun <script>',
      venueName: 'Green Arena',
      courtName: 'Turf 1',
      bookingCode: 'TF-9988',
      whenLabel: 'Sat 28 Nov, 7:00 PM',
      amountLabel: '₹1,200',
    });
    expect(res.configured).toBe(false);
    expect(res.sent).toBe(false);
  });
});
