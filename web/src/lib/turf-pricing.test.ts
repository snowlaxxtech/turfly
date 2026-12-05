import { describe, expect, it } from 'vitest';
import { calculateTurfPricing } from '@/components/growth/turf-pricing';

describe('calculateTurfPricing', () => {
  it('computes gross potential, target revenue and break-even from owner inputs', () => {
    const result = calculateTurfPricing({
      courts: 2,
      hoursPerDay: 10,
      daysPerMonth: 26,
      occupancyPercent: 50,
      pricePerHourRupees: 800,
      monthlyRunningCostRupees: 100_000,
    });

    expect(result).not.toBeNull();
    expect(result!.potentialHoursPerMonth).toBe(520);
    expect(result!.monthlyGrossPotentialRupees).toBe(416_000);
    expect(result!.bookedHoursAtTarget).toBe(260);
    expect(result!.revenueAtTargetRupees).toBe(208_000);
    expect(result!.breakEven).toEqual({
      monthlyRunningCostRupees: 100_000,
      breakEvenHours: 125,
      breakEvenOccupancyPercent: 24.04,
      differenceAtTargetRupees: 108_000,
      targetCoversRunningCosts: true,
    });
  });

  it('shows when running costs need more than full occupancy', () => {
    const result = calculateTurfPricing({
      courts: 1,
      hoursPerDay: 2,
      daysPerMonth: 4,
      occupancyPercent: 50,
      pricePerHourRupees: 100,
      monthlyRunningCostRupees: 10_000,
    });

    expect(result).not.toBeNull();
    expect(result!.potentialHoursPerMonth).toBe(8);
    expect(result!.breakEven!.breakEvenHours).toBe(100);
    expect(result!.breakEven!.breakEvenOccupancyPercent).toBe(1250);
    expect(result!.breakEven!.differenceAtTargetRupees).toBe(-9_600);
    expect(result!.breakEven!.targetCoversRunningCosts).toBe(false);
  });

  it('omits break-even when no positive running cost is supplied', () => {
    const result = calculateTurfPricing({
      courts: 1,
      hoursPerDay: 8,
      daysPerMonth: 26,
      occupancyPercent: 40,
      pricePerHourRupees: 600,
    });

    expect(result).not.toBeNull();
    expect(result!.monthlyGrossPotentialRupees).toBe(124_800);
    expect(result!.bookedHoursAtTarget).toBe(83.2);
    expect(result!.revenueAtTargetRupees).toBe(49_920);
    expect(result!.breakEven).toBeNull();
  });

  it('treats a zero running cost as no break-even calculation', () => {
    const result = calculateTurfPricing({
      courts: 1,
      hoursPerDay: 1,
      daysPerMonth: 1,
      occupancyPercent: 0,
      pricePerHourRupees: 100,
      monthlyRunningCostRupees: 0,
    });

    expect(result).not.toBeNull();
    expect(result!.revenueAtTargetRupees).toBe(0);
    expect(result!.breakEven).toBeNull();
  });

  it('accepts half-hour operating windows', () => {
    const result = calculateTurfPricing({
      courts: 1,
      hoursPerDay: 7.5,
      daysPerMonth: 26,
      occupancyPercent: 30,
      pricePerHourRupees: 500,
    });

    expect(result!.potentialHoursPerMonth).toBe(195);
    expect(result!.monthlyGrossPotentialRupees).toBe(97_500);
    expect(result!.bookedHoursAtTarget).toBe(58.5);
    expect(result!.revenueAtTargetRupees).toBe(29_250);
  });

  it('returns null for impossible or malformed inputs instead of guessing', () => {
    const valid = {
      courts: 1,
      hoursPerDay: 8,
      daysPerMonth: 26,
      occupancyPercent: 40,
      pricePerHourRupees: 600,
    };

    expect(calculateTurfPricing({ ...valid, courts: 0 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, courts: 1.5 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, hoursPerDay: 0.25 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, hoursPerDay: 25 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, daysPerMonth: 0 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, daysPerMonth: 32 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, daysPerMonth: 12.5 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, occupancyPercent: -1 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, occupancyPercent: 101 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, pricePerHourRupees: 0 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, monthlyRunningCostRupees: -1 })).toBeNull();
    expect(calculateTurfPricing({ ...valid, occupancyPercent: Number.NaN })).toBeNull();
  });
});
