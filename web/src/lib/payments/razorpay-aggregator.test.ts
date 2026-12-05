import { describe, expect, it } from 'vitest';
import {
  aggregatorOnboardSchema,
  getRazorpayAggregatorConfig,
} from './razorpay-aggregator';

describe('razorpay aggregator onboarding', () => {
  it('validates Indian PAN, IFSC, PIN, phone, and bank account format', () => {
    const valid = aggregatorOnboardSchema.safeParse({
      venueId: '045c1cdd-e386-43df-9bc5-a40446ca1662',
      legalBusinessName: 'Greenlane Sports Arena',
      businessType: 'proprietorship',
      ownerName: 'Sai Vamshi',
      email: 'owner@bookturfly.in',
      phone: '9876543210',
      pan: 'abcde1234f',
      gst: '',
      street: '12 Jubilee Hills Road',
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500033',
      bankAccountNumber: '123456789012',
      bankIfsc: 'hdfc0001234',
      beneficiaryName: 'Sai Vamshi',
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.pan).toBe('ABCDE1234F');
      expect(valid.data.bankIfsc).toBe('HDFC0001234');
    }

    const badPan = aggregatorOnboardSchema.safeParse({
      venueId: '045c1cdd-e386-43df-9bc5-a40446ca1662',
      legalBusinessName: 'Greenlane Sports Arena',
      ownerName: 'Sai Vamshi',
      email: 'owner@bookturfly.in',
      phone: '9876543210',
      pan: 'INVALID',
      street: '12 Jubilee Hills Road',
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500033',
      bankAccountNumber: '123456789012',
      bankIfsc: 'HDFC0001234',
      beneficiaryName: 'Sai Vamshi',
    });
    expect(badPan.success).toBe(false);
  });

  it('resolves partner key config and hosted onboarding UI URL safely', () => {
    const empty = getRazorpayAggregatorConfig({});
    expect(empty.configured).toBe(false);
    expect(empty.onboardingUiUrl).toBeNull();

    const active = getRazorpayAggregatorConfig({
      RAZORPAY_PARTNER_KEY_ID: 'rzp_test_partner_123',
      RAZORPAY_PARTNER_KEY_SECRET: 'secret_xyz',
      RAZORPAY_ONBOARDING_UI_URL: 'https://easy.razorpay.com/onboarding/l/turfly',
    });
    expect(active.configured).toBe(true);
    expect(active.onboardingUiUrl).toBe('https://easy.razorpay.com/onboarding/l/turfly');

    const unsafeUrl = getRazorpayAggregatorConfig({
      RAZORPAY_PARTNER_KEY_ID: 'rzp_test_partner_123',
      RAZORPAY_PARTNER_KEY_SECRET: 'secret_xyz',
      RAZORPAY_ONBOARDING_UI_URL: 'javascript:alert(1)',
    });
    expect(unsafeUrl.onboardingUiUrl).toBeNull();
  });
});
