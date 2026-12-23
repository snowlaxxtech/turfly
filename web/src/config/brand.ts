/**
 * Single source of truth for BookTurfly brand identity, business contacts,
 * core pricing, hold durations, and watermark labels across web pages,
 * legal notices, emails, and downloadable PDFs.
 */

export const BRAND_CONFIG = {
  name: 'BookTurfly',
  domain: 'bookturfly.in',
  url: 'https://bookturfly.in',
  watermarkText: 'BookTurfly.in',
  poweredByText: 'Powered by BookTurfly.in',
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
  email: 'founder@bookturfly.in',
  reportsEmail: (process.env.EMAIL_FROM_REPORTS || '').trim() || 'reports@bookturfly.in',
  phoneE164: '+919225133102',
  phoneDisplay: '+91 92251 33102',
  whatsappDigits: '919225133102',
  holdDurationMinutes: 5,
  paymentExpiryMinutes: 6,
  defaultAdvancePercent: 35,
  commissionPercent: 0,
  showPublicRatings: false,
  showPublicPricing: false,
  razorpayPartnerFeeLabel:
    'Custom Razorpay partner rates discussed during onboarding (0% BookTurfly markup; ₹0 on Pay at Venue & Direct UPI)',
  pricing: {
    coreMonthlyInr: 1499,
    coreAnnualInr: 11999,
    growthAlertsAddonMonthlyInr: 299,
    multiVenueMonthlyInr: 2499,
    multiVenueAnnualInr: 24990,
    extraCourtMonthlyInr: 500,
    enterpriseBaseCourts: 9,
    enterpriseMonthlyCapInr: 9999,
  },
} as const;

export function brandEmailHref(subject?: string): string {
  if (!subject) return `mailto:${BRAND_CONFIG.email}`;
  return `mailto:${BRAND_CONFIG.email}?subject=${encodeURIComponent(subject)}`;
}

export function brandPhoneHref(): string {
  return `tel:${BRAND_CONFIG.phoneE164}`;
}

export function brandWhatsAppHref(
  message = 'Hi BookTurfly, I want to see a demo for my turf.'
): string {
  return `https://wa.me/${BRAND_CONFIG.whatsappDigits}?text=${encodeURIComponent(message)}`;
}
