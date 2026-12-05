import { describe, expect, it, afterEach } from 'vitest';
import {
  validateEmailStrict,
  validateMeaningfulText,
  validatePhoneStrict,
} from './inputs';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';

describe('strict website & onboarding validators', () => {
  const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (prevAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
  });

  it('enforces exact 10-digit Indian numbers without truncating extra digits', () => {
    expect(validatePhoneStrict('9876543210', 'IN')).toEqual({
      valid: true,
      digits: '9876543210',
      e164: '+919876543210',
      error: null,
    });
    expect(validatePhoneStrict('+91 98765 43210', 'IN').valid).toBe(true);
    expect(validatePhoneStrict('987654321', 'IN').valid).toBe(false);
    expect(validatePhoneStrict('98765432109', 'IN').valid).toBe(false);
    expect(validatePhoneStrict('5123456789', 'IN').valid).toBe(false);
  });

  it('validates country-specific mobile lengths accurately', () => {
    expect(validatePhoneStrict('501234567', 'AE').valid).toBe(true);
    expect(validatePhoneStrict('5012345678', 'AE').valid).toBe(false);
    expect(validatePhoneStrict('91234567', 'SG').valid).toBe(true);
    expect(validatePhoneStrict('4123456789', 'US').valid).toBe(true);
  });

  it('enforces strict email format requiring @ and valid domain', () => {
    expect(validateEmailStrict('owner@greenlane.in').valid).toBe(true);
    expect(validateEmailStrict('ownergreenlane.in').valid).toBe(false);
    expect(validateEmailStrict('owner@localhost').valid).toBe(false);
    expect(validateEmailStrict('owner @greenlane.in').valid).toBe(false);
  });

  it('rejects vague placeholders and repeated-character inputs', () => {
    expect(validateMeaningfulText('Green Lane Arena', 'Venue name')).toBeNull();
    expect(validateMeaningfulText('test', 'Venue name')).not.toBeNull();
    expect(validateMeaningfulText('aaaa', 'Venue name')).not.toBeNull();
    expect(validateMeaningfulText('asdf', 'City')).not.toBeNull();
  });

  it('preserves first-party subdomains in auth origin resolution while blocking external hosts', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://bookturfly.in';
    expect(resolveTrustedAppOrigin('https://greenfield.bookturfly.in/auth/callback')).toBe(
      'https://greenfield.bookturfly.in',
    );
    expect(resolveTrustedAppOrigin('https://evil.example.com/auth/callback')).toBe('https://bookturfly.in');
  });
});
