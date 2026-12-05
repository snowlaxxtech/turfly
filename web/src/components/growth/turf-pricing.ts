/**
 * Pure arithmetic for the public turf pricing calculator.
 *
 * Deliberately contains no benchmarks, recommended prices, occupancy averages
 * or market claims. Every output is derived only from values the owner enters.
 * Safe to import from server components, client components and unit tests.
 */

export const TURF_PRICING_LIMITS = {
  courtsMin: 1,
  courtsMax: 100,
  hoursPerDayMin: 0.5,
  hoursPerDayMax: 24,
  daysPerMonthMin: 1,
  daysPerMonthMax: 31,
  occupancyMin: 0,
  occupancyMax: 100,
  pricePerHourMaxRupees: 1_000_000,
} as const;

export interface TurfPricingInput {
  /** Number of separately bookable courts/pitches. */
  courts: number;
  /** Bookable open hours per court per day, e.g. 8 or 7.5. */
  hoursPerDay: number;
  /** Open days in the month, 1-31. */
  daysPerMonth: number;
  /** The owner's own target occupancy, 0-100. Not a BookTurfly benchmark. */
  occupancyPercent: number;
  /** Selling price per court-hour in whole rupees. */
  pricePerHourRupees: number;
  /** Optional monthly running cost used only for the break-even estimate. */
  monthlyRunningCostRupees?: number | null;
}

export interface TurfBreakEvenProjection {
  monthlyRunningCostRupees: number;
  breakEvenHours: number;
  breakEvenOccupancyPercent: number;
  /** Revenue at target occupancy minus monthly running costs. */
  differenceAtTargetRupees: number;
  targetCoversRunningCosts: boolean;
}

export interface TurfPricingProjection {
  potentialHoursPerMonth: number;
  monthlyGrossPotentialRupees: number;
  bookedHoursAtTarget: number;
  revenueAtTargetRupees: number;
  /**
   * Null when no positive monthly running cost is supplied. A break-even of
   * zero would be technically true but useless, so the page asks for a cost.
   */
  breakEven: TurfBreakEvenProjection | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Returns null for input that cannot produce an honest projection. The UI
 * should show a validation message rather than guess or clamp silently.
 */
export function calculateTurfPricing(input: TurfPricingInput): TurfPricingProjection | null {
  const {
    courts,
    hoursPerDay,
    daysPerMonth,
    occupancyPercent,
    pricePerHourRupees,
    monthlyRunningCostRupees,
  } = input;

  if (!Number.isInteger(courts) || courts < TURF_PRICING_LIMITS.courtsMin || courts > TURF_PRICING_LIMITS.courtsMax) {
    return null;
  }
  if (
    !isFiniteNumber(hoursPerDay) ||
    hoursPerDay < TURF_PRICING_LIMITS.hoursPerDayMin ||
    hoursPerDay > TURF_PRICING_LIMITS.hoursPerDayMax
  ) {
    return null;
  }
  if (
    !Number.isInteger(daysPerMonth) ||
    daysPerMonth < TURF_PRICING_LIMITS.daysPerMonthMin ||
    daysPerMonth > TURF_PRICING_LIMITS.daysPerMonthMax
  ) {
    return null;
  }
  if (
    !isFiniteNumber(occupancyPercent) ||
    occupancyPercent < TURF_PRICING_LIMITS.occupancyMin ||
    occupancyPercent > TURF_PRICING_LIMITS.occupancyMax
  ) {
    return null;
  }
  if (
    !isFiniteNumber(pricePerHourRupees) ||
    pricePerHourRupees <= 0 ||
    pricePerHourRupees > TURF_PRICING_LIMITS.pricePerHourMaxRupees
  ) {
    return null;
  }
  if (
    monthlyRunningCostRupees != null &&
    (!isFiniteNumber(monthlyRunningCostRupees) || monthlyRunningCostRupees < 0)
  ) {
    return null;
  }

  const potentialHoursPerMonth = round2(courts * hoursPerDay * daysPerMonth);
  const monthlyGrossPotentialRupees = round2(potentialHoursPerMonth * pricePerHourRupees);
  const bookedHoursAtTarget = round2((potentialHoursPerMonth * occupancyPercent) / 100);
  const revenueAtTargetRupees = round2(bookedHoursAtTarget * pricePerHourRupees);

  let breakEven: TurfBreakEvenProjection | null = null;
  if (monthlyRunningCostRupees != null && monthlyRunningCostRupees > 0) {
    const breakEvenHours = round2(monthlyRunningCostRupees / pricePerHourRupees);
    const breakEvenOccupancyPercent = round2((breakEvenHours / potentialHoursPerMonth) * 100);
    const differenceAtTargetRupees = round2(revenueAtTargetRupees - monthlyRunningCostRupees);

    breakEven = {
      monthlyRunningCostRupees,
      breakEvenHours,
      breakEvenOccupancyPercent,
      differenceAtTargetRupees,
      targetCoversRunningCosts: differenceAtTargetRupees >= 0,
    };
  }

  return {
    potentialHoursPerMonth,
    monthlyGrossPotentialRupees,
    bookedHoursAtTarget,
    revenueAtTargetRupees,
    breakEven,
  };
}
