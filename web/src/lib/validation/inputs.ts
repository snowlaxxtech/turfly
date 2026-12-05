export type PhoneCountryCode = 'IN' | 'US' | 'GB' | 'AE' | 'SG' | 'AU';

export interface CountryPhoneRule {
  code: PhoneCountryCode;
  dialCode: string;
  label: string;
  minDigits: number;
  maxDigits: number;
  pattern: RegExp;
  hint: string;
}

export const COUNTRY_PHONE_RULES: Record<PhoneCountryCode, CountryPhoneRule> = {
  IN: {
    code: 'IN',
    dialCode: '+91',
    label: 'India (+91)',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[6-9]\d{9}$/,
    hint: 'Enter an exact 10-digit Indian mobile number (starting with 6-9).',
  },
  US: {
    code: 'US',
    dialCode: '+1',
    label: 'USA / Canada (+1)',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[2-9]\d{9}$/,
    hint: 'Enter a valid 10-digit US/Canada mobile number.',
  },
  GB: {
    code: 'GB',
    dialCode: '+44',
    label: 'UK (+44)',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^7\d{9}$/,
    hint: 'Enter a valid 10-digit UK mobile number starting with 7.',
  },
  AE: {
    code: 'AE',
    dialCode: '+971',
    label: 'UAE (+971)',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^5\d{8}$/,
    hint: 'Enter a valid 9-digit UAE mobile number starting with 5.',
  },
  SG: {
    code: 'SG',
    dialCode: '+65',
    label: 'Singapore (+65)',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[89]\d{7}$/,
    hint: 'Enter a valid 8-digit Singapore mobile number.',
  },
  AU: {
    code: 'AU',
    dialCode: '+61',
    label: 'Australia (+61)',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^4\d{8}$/,
    hint: 'Enter a valid 9-digit Australia mobile number starting with 4.',
  },
};

export interface PhoneValidationResult {
  valid: boolean;
  digits: string;
  e164: string | null;
  error: string | null;
}

/**
 * Validates mobile numbers strictly by country without silently truncating
 * over-length numbers (neither fewer nor extra digits are accepted).
 */
export function validatePhoneStrict(
  raw: unknown,
  country: PhoneCountryCode = 'IN',
): PhoneValidationResult {
  const rule = COUNTRY_PHONE_RULES[country] ?? COUNTRY_PHONE_RULES.IN;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { valid: false, digits: '', e164: null, error: rule.hint };
  }

  let digits = trimmed.replace(/\D/g, '');
  const dialDigits = rule.dialCode.replace(/\D/g, '');

  // Strip the country dial prefix ONLY when the input includes the exact dial code
  // with expected length, or a single leading zero STD prefix of length rule.maxDigits + 1.
  if (trimmed.startsWith('+') || digits.length === rule.maxDigits + dialDigits.length) {
    if (digits.startsWith(dialDigits)) {
      digits = digits.slice(dialDigits.length);
    }
  } else if (digits.length === rule.maxDigits + 1 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (digits.length < rule.minDigits || digits.length > rule.maxDigits) {
    return {
      valid: false,
      digits,
      e164: null,
      error: `${rule.hint} (${digits.length}/${rule.maxDigits} digits entered)`,
    };
  }

  if (!rule.pattern.test(digits)) {
    return { valid: false, digits, e164: null, error: rule.hint };
  }

  return {
    valid: true,
    digits,
    e164: `${rule.dialCode}${digits}`,
    error: null,
  };
}

export const STRICT_EMAIL_PATTERN = /^[^\s@<>()[\],;:\\"]+@[^\s@<>()[\],;:\\"]+\.[A-Za-z]{2,24}$/;

export function validateEmailStrict(raw: unknown): {
  valid: boolean;
  normalized: string;
  error: string | null;
} {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Enter your email address.' };
  }
  if (!normalized.includes('@')) {
    return { valid: false, normalized, error: 'Email address must include @ and a domain (e.g. name@domain.com).' };
  }
  if (normalized.length > 254 || !STRICT_EMAIL_PATTERN.test(normalized)) {
    return { valid: false, normalized, error: 'Enter a valid email address with @ and a domain extension (e.g. you@venue.in).' };
  }
  const [, domainPart = ''] = normalized.split('@');
  if (domainPart.startsWith('.') || domainPart.endsWith('.') || domainPart.includes('..')) {
    return { valid: false, normalized, error: 'Enter a valid email domain after @.' };
  }
  return { valid: true, normalized, error: null };
}

const OBVIOUS_VAGUE_WORDS = new Set([
  'test',
  'testing',
  'asdf',
  'qwerty',
  'dummy',
  'sample',
  'temp',
  'na',
  'n/a',
  'none',
  'null',
  'undefined',
  'abc',
  'xyz',
]);

/** Rejects keyboard mashes, repeated single letters, and obvious test strings in public venue fields. */
export function validateMeaningfulText(
  raw: unknown,
  label: string,
  minLength = 2,
  maxLength = 120,
): string | null {
  const value = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  if (value.length < minLength) {
    return `${label} must be at least ${minLength} characters.`;
  }
  if (value.length > maxLength) {
    return `${label} must be under ${maxLength} characters.`;
  }
  if (!/[A-Za-z\u0900-\u097F]/.test(value)) {
    return `${label} must include letters, not only numbers or symbols.`;
  }
  if (/^(.)\1{2,}$/i.test(value.replace(/\s+/g, ''))) {
    return `Enter a real ${label.toLowerCase()} instead of repeated characters.`;
  }
  if (OBVIOUS_VAGUE_WORDS.has(value.toLowerCase())) {
    return `Enter your real ${label.toLowerCase()} rather than a placeholder like "${value}".`;
  }
  return null;
}
