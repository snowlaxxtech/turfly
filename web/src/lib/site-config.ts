import { BRAND_DOMAIN, BRAND_NAME } from '@/lib/brand';

export interface PricingTier {
  id: 'core' | 'growth' | 'enterprise';
  code: 'starter' | 'growth' | 'enterprise';
  name: string;
  capacityLabel: string;
  maxVenues: number | null;
  minCourts: number;
  maxCourts: number | null;
  monthlyPriceInr: number;
  annualPriceInr: number | null;
  extraCourtPriceInr: number;
  capMonthlyInr: number | null;
  highlight?: boolean;
  tagline: string;
  features: readonly string[];
}

export const SITE_CONFIG = {
  brandName: BRAND_NAME,
  brandDomain: BRAND_DOMAIN,
  legalEntityName:
    (process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME || '').trim() || 'BookTurfly',
  registeredAddress:
    (process.env.NEXT_PUBLIC_REGISTERED_ADDRESS || '').trim() ||
    'Mumbai Metropolitan Region, Maharashtra, India',
  grievanceOfficerName:
    (process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER || '').trim() ||
    'BookTurfly Founder Desk',
  founderName: 'BookTurfly Team',
  founderRole: 'Founder Desk',
  businessEmail: 'founder@bookturfly.in',
  businessPhone: '+919225133102',
  businessPhoneDisplay: '+91 92251 33102',
  whatsappNumber: '919225133102',
  pricePerMonth: 1499,
  annualPrice: 14999,
  annualListPrice: 17988,
  foundingTier2AnnualPrice: 11988,
  growthPricePerMonth: 2499,
  growthAnnualPrice: 24990,
  enterpriseExtraCourtPrice: 500,
  enterpriseBaseCourts: 9,
  enterpriseMonthlyCap: 9999,
  annualFreeMonths: 2,
  foundingSlots: 50,
  defaultAdvancePercent: 35,
  holdDurationMinutes: 5,
  paymentExpiryMinutes: 6,
  guaranteeEnabled: false,
  showGstNote: true,
  setupIncluded: true,
  commissionPercent: 0,
} as const;

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: 'core',
    code: 'starter',
    name: 'Single Venue (Core)',
    capacityLabel: '1 Venue · 1-3 Courts',
    maxVenues: 1,
    minCourts: 1,
    maxCourts: 3,
    monthlyPriceInr: SITE_CONFIG.pricePerMonth,
    annualPriceInr: SITE_CONFIG.annualPrice,
    extraCourtPriceInr: 0,
    capMonthlyInr: null,
    highlight: true,
    tagline: 'Everything a single turf needs to take 0% commission direct bookings.',
    features: [
      '1 venue · up to 3 bookable courts',
      'Branded website + custom domain + 360 tour embed',
      '5-minute active UPI holds & 35% advance / Pay at Venue',
      'Online, phone & walk-in calendar + daily EOD summary',
      'Same-day launch (2-3 hours) & GBP Book button setup',
    ],
  },
  {
    id: 'growth',
    code: 'growth',
    name: 'Multi-Venue / Growth',
    capacityLabel: 'Up to 3 Venues · 4-9 Courts',
    maxVenues: 3,
    minCourts: 4,
    maxCourts: 9,
    monthlyPriceInr: SITE_CONFIG.growthPricePerMonth,
    annualPriceInr: SITE_CONFIG.growthAnnualPrice,
    extraCourtPriceInr: 0,
    capMonthlyInr: null,
    tagline: 'Built for multi-court arenas and 2-3 branch operators.',
    features: [
      'Up to 3 venues · 4 to 9 total bookable courts',
      'Combined parent-child pitch locking (5v5 + 7v7)',
      'Caretaker shift handover & "Who\'s Holding Cash" ledger',
      '1-tap Monsoon Rain-Credit engine & dynamic price grid',
      'Expense ledger, partner split & traffic source reports',
    ],
  },
  {
    id: 'enterprise',
    code: 'enterprise',
    name: 'Arena Chain / Enterprise',
    capacityLabel: '4+ Venues or 10+ Courts',
    maxVenues: null,
    minCourts: 10,
    maxCourts: null,
    monthlyPriceInr: SITE_CONFIG.growthPricePerMonth + SITE_CONFIG.enterpriseExtraCourtPrice,
    annualPriceInr: null,
    extraCourtPriceInr: SITE_CONFIG.enterpriseExtraCourtPrice,
    capMonthlyInr: SITE_CONFIG.enterpriseMonthlyCap,
    tagline: '₹2,499/mo + ₹500/court above 9 courts (capped at ₹9,999/mo).',
    features: [
      '4+ venues or 10+ courts · capped at ₹9,999/month',
      'Dedicated WhatsApp account onboarding & custom domain fleet',
      'Multi-entity GST billing & role-scoped branch analytics',
      'Tier-1 aggregator off-peak sync & inbound alert parser',
      '15% off on annual chain contracts',
    ],
  },
] as const;

/**
 * Strictly monotonic plan calculation across court and venue counts:
 * - 1 venue & 1..3 courts -> ₹1,499/mo
 * - Up to 3 venues & up to 9 courts -> ₹2,499/mo
 * - 10+ courts (or 4+ venues) -> ₹2,499 + ₹500 per court above 9, capped at ₹9,999/mo
 */
export function calculatePlanMonthlyInr(courts: number, venues = 1): {
  tier: PricingTier;
  monthlyInr: number;
  annualInr: number;
} {
  const safeCourts = Math.max(1, Math.floor(courts || 1));
  const safeVenues = Math.max(1, Math.floor(venues || 1));

  if (safeVenues === 1 && safeCourts <= 3) {
    return {
      tier: PRICING_TIERS[0],
      monthlyInr: SITE_CONFIG.pricePerMonth,
      annualInr: SITE_CONFIG.annualPrice,
    };
  }
  if (safeVenues <= 3 && safeCourts <= 9) {
    return {
      tier: PRICING_TIERS[1],
      monthlyInr: SITE_CONFIG.growthPricePerMonth,
      annualInr: SITE_CONFIG.growthAnnualPrice,
    };
  }
  const extraCourts = Math.max(1, safeCourts - SITE_CONFIG.enterpriseBaseCourts);
  const uncapped =
    SITE_CONFIG.growthPricePerMonth + extraCourts * SITE_CONFIG.enterpriseExtraCourtPrice;
  const monthlyInr = Math.min(SITE_CONFIG.enterpriseMonthlyCap, uncapped);
  const annualInr = Math.round(monthlyInr * 12 * 0.85);
  return {
    tier: PRICING_TIERS[2],
    monthlyInr,
    annualInr,
  };
}

/** Rupees saved by paying annually instead of 12 monthly payments. */
export function annualSaving(): number {
  return SITE_CONFIG.pricePerMonth * 12 - SITE_CONFIG.annualPrice;
}

/** Effective per-month cost of the annual plan, rounded to the nearest rupee. */
export function annualMonthlyEquivalent(): number {
  return Math.round(SITE_CONFIG.annualPrice / 12);
}

export function businessEmailHref(subject?: string): string {
  if (!subject) return `mailto:${SITE_CONFIG.businessEmail}`;
  return `mailto:${SITE_CONFIG.businessEmail}?subject=${encodeURIComponent(subject)}`;
}

export function businessPhoneHref(): string {
  return `tel:${SITE_CONFIG.businessPhone}`;
}

export function whatsappHref(message = 'Hi BookTurfly, I want to get my turf online.'): string | null {
  const number = SITE_CONFIG.whatsappNumber.replace(/\D/g, '');
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    numberingSystem: 'latn',
  }).format(amount);
}
