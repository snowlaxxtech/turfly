import { describe, expect, it } from 'vitest';
import { PRICING_TIERS, SITE_CONFIG, calculatePlanMonthlyInr } from './site-config';

describe('SITE_CONFIG & monotonic pricing ladder', () => {
  it('enforces founder@bookturfly.in and +91 92251 33102 as sole contact details', () => {
    expect(SITE_CONFIG.businessEmail).toBe('founder@bookturfly.in');
    expect(SITE_CONFIG.businessPhoneDisplay).toBe('+91 92251 33102');
    expect(SITE_CONFIG.whatsappNumber).toBe('919225133102');
    expect(SITE_CONFIG.defaultAdvancePercent).toBe(35);
    expect(SITE_CONFIG.holdDurationMinutes).toBe(5);
    expect(SITE_CONFIG.paymentExpiryMinutes).toBe(6);
  });

  it('prices Single Venue (1 venue, 1-3 courts) at Rs 1,499/mo', () => {
    expect(calculatePlanMonthlyInr(1, 1).monthlyInr).toBe(1499);
    expect(calculatePlanMonthlyInr(2, 1).monthlyInr).toBe(1499);
    expect(calculatePlanMonthlyInr(3, 1).monthlyInr).toBe(1499);
  });

  it('prices Multi-Venue / Growth (up to 3 venues, 4-9 courts) at Rs 2,499/mo', () => {
    expect(calculatePlanMonthlyInr(4, 1).monthlyInr).toBe(2499);
    expect(calculatePlanMonthlyInr(9, 1).monthlyInr).toBe(2499);
    expect(calculatePlanMonthlyInr(3, 2).monthlyInr).toBe(2499);
    expect(calculatePlanMonthlyInr(9, 3).monthlyInr).toBe(2499);
  });

  it('prices Enterprise (10+ courts or 4+ venues) at Rs 2,499 + Rs 500/court above 9, capped at Rs 9,999/mo', () => {
    expect(calculatePlanMonthlyInr(10, 1).monthlyInr).toBe(2999);
    expect(calculatePlanMonthlyInr(11, 2).monthlyInr).toBe(3499);
    expect(calculatePlanMonthlyInr(15, 3).monthlyInr).toBe(5499);
    expect(calculatePlanMonthlyInr(24, 4).monthlyInr).toBe(9999);
    expect(calculatePlanMonthlyInr(40, 8).monthlyInr).toBe(9999);
  });

  it('is strictly monotonic as court count increases', () => {
    let previous = 0;
    for (let courts = 1; courts <= 30; courts += 1) {
      const result = calculatePlanMonthlyInr(courts, 1);
      expect(result.monthlyInr).toBeGreaterThanOrEqual(previous);
      previous = result.monthlyInr;
    }
    expect(PRICING_TIERS).toHaveLength(3);
  });
});
