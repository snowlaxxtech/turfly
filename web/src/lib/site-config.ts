import { BRAND_DOMAIN, BRAND_NAME } from '@/lib/brand';

export const SITE_CONFIG = {
  brandName: BRAND_NAME,
  brandDomain: BRAND_DOMAIN,
  founderName: 'BookTurfly Team',
  founderRole: 'Founder Desk',
  businessEmail: 'founder@bookturfly.in',
  businessPhone: '+919225133102',
  businessPhoneDisplay: '+91 92251 33102',
  whatsappNumber: '919225133102',
  pricePerMonth: 1499,
  annualPrice: 14999,
  annualListPrice: 17988,
  annualFreeMonths: 2,
  foundingSlots: 50,
  guaranteeEnabled: false,
  showGstNote: true,
  setupIncluded: true,
  commissionPercent: 0,
} as const;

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
