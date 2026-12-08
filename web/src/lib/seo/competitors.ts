import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

export const COMPETITOR_SLUGS = ['playo', 'hudle'] as const;
export type CompetitorSlug = (typeof COMPETITOR_SLUGS)[number];

export interface ComparisonRow {
  feature: string;
  competitor: string;
  bookturfly: string;
}

export interface CostComponentCard {
  title: string;
  tag: string;
  detail: string;
}

export interface VolumeScenario {
  label: string;
  monthlySlots: number;
  avgSlotInr: number;
  lowRatePercent: number;
  highRatePercent: number;
}

export interface TransitionStep {
  title: string;
  detail: string;
}

export interface CompetitorFaq {
  question: string;
  answer: string;
}

export interface CompetitorProfile {
  slug: CompetitorSlug;
  name: string;
  vsPath: `/vs/${CompetitorSlug}`;
  pricingPath: `/${CompetitorSlug}-pricing`;
  vsTitle: string;
  vsHeadlinePrefix: string;
  vsHeadlineItalic: string;
  vsDescription: string;
  vsKeywords: readonly string[];
  pricingTitle: string;
  pricingHeadlinePrefix: string;
  pricingHeadlineItalic: string;
  pricingDescription: string;
  pricingKeywords: readonly string[];
  termsDisclaimer: string;
  calculatorHint: string;
  defaultBookings: number;
  defaultAverage: number;
  defaultCommission: number;
  vsHeroSummary: string;
  pricingHeroSummary: string;
  whereCompetitorFits: readonly string[];
  whereBookTurflyFits: readonly string[];
  comparisonRows: readonly ComparisonRow[];
  pricingComponents: readonly CostComponentCard[];
  volumeScenarios: readonly VolumeScenario[];
  publishedVsNegotiated: readonly {
    aspect: string;
    competitor: string;
    bookturfly: string;
  }[];
  migrationSteps: readonly TransitionStep[];
  vsFaqs: readonly CompetitorFaq[];
  pricingFaqs: readonly CompetitorFaq[];
}

const FLAT_MONTHLY = formatInr(SITE_CONFIG.pricePerMonth);
const FLAT_ANNUAL = formatInr(SITE_CONFIG.annualPrice);
const FLAT_ANNUAL_EQUIV = formatInr(annualMonthlyEquivalent());

export const COMPETITOR_PROFILES: Record<CompetitorSlug, CompetitorProfile> = {
  playo: {
    slug: 'playo',
    name: 'Playo',
    vsPath: '/vs/playo',
    pricingPath: '/playo-pricing',
    vsTitle: 'BookTurfly vs Playo for Turf Owners (0% Commission vs Marketplace)',
    vsHeadlinePrefix: 'BookTurfly vs Playo for Indian ',
    vsHeadlineItalic: 'turf owners.',
    vsDescription:
      'Fair 2026 comparison of BookTurfly flat-fee turf booking software (₹1,499/mo, 0% commission) vs Playo marketplace bookings. Note: Playo partner terms vary by venue negotiation.',
    vsKeywords: [
      'BookTurfly vs Playo',
      'Playo alternative for turf owners',
      'Playo vs direct turf booking website',
      'zero commission turf booking software India',
      'box cricket booking portal India',
    ],
    pricingTitle: 'Playo Pricing for Turf Owners in India (2026 Fee Breakdown & Calculator)',
    pricingHeadlinePrefix: 'Playo pricing for turf owners: ',
    pricingHeadlineItalic: 'what you actually pay.',
    pricingDescription:
      'Transparent breakdown of Playo partner commission structures in India (which vary by venue negotiation) vs BookTurfly flat ₹1,499/month zero-commission turf booking software.',
    pricingKeywords: [
      'Playo pricing for turf owners',
      'Playo commission percentage India',
      'Playo partner charges turf',
      'Playo alternative zero commission',
      'turf booking software pricing India',
    ],
    termsDisclaimer:
      'Transparency note: Playo does not publish a single universal partner rate card online. Venue commission percentages, onboarding packages, player convenience fees, and settlement cycles vary by city, sport, court count, and individual venue negotiation. All percentage scenarios below are illustrative; enter your exact negotiated partner rate in the calculator to model your own numbers.',
    calculatorHint:
      'Playo partner rates vary by venue negotiation. Type your actual agreed % rate and monthly slots.',
    defaultBookings: 100,
    defaultAverage: 1200,
    defaultCommission: 12,
    vsHeroSummary:
      'Playo is a popular consumer discovery app that helps new venues find first-time players. BookTurfly is your own branded turf booking website and operations desk for a flat ₹1,499/month with 0% BookTurfly commission so repeat captains and Google Maps visitors never cost you a percentage cut.',
    pricingHeroSummary:
      'Before signing or renewing a partner agreement, model what percentage-based marketplace pricing costs at 60, 120, or 240 monthly turf slots compared with a published flat ₹1,499/month subscription.',
    whereCompetitorFits: [
      'Launching a brand-new turf in a metro city that needs third-party player discovery during Months 1 to 3.',
      'Filling unsold Tuesday or Wednesday daytime hours where paying an acquisition cut beats leaving a pitch empty.',
      'Reaching solo players looking to join community games or drop-in sessions inside a consumer sports app.',
    ],
    whereBookTurflyFits: [
      'Turning Google Business Profile, Instagram bio, and WhatsApp repeat captains into 0% commission direct bookings.',
      'Running your own branded site (yourturf.bookturfly.in or a custom domain) with zero rival venues shown beside your courts.',
      'Keeping direct bank payouts via your own Razorpay account (0% BookTurfly fee; negotiated 0.8% + GST Razorpay partner rate; ₹0 Pay at Venue).',
      'Preventing Friday-night clashes with 5-minute Postgres holds, multi-court rules, and a caretaker walk-in cash register.',
    ],
    comparisonRows: [
      {
        feature: 'Pricing structure',
        competitor: 'Marketplace partner model; venue commission & terms vary by city, sport, and negotiation',
        bookturfly: `Published flat ${FLAT_MONTHLY}/month (${FLAT_ANNUAL}/year, ${FLAT_ANNUAL_EQUIV}/mo) with 0% booking commission`,
      },
      {
        feature: 'Cost on 100 repeat bookings (₹1,200 avg)',
        competitor: 'Scales with turnover (e.g. ₹12,000/mo at an illustrative 10% rate or ₹18,000/mo at 15%)',
        bookturfly: `${FLAT_MONTHLY}/month flat regardless of whether you sell 50 or 400 slots`,
      },
      {
        feature: 'Online storefront & branding',
        competitor: 'Shared marketplace venue profile alongside nearby competing turfs',
        bookturfly: 'Dedicated branded booking website on your subdomain or custom domain with only your courts',
      },
      {
        feature: 'Payment settlement',
        competitor: 'Collected on marketplace checkout and settled on the agreed partner payout schedule',
        bookturfly: 'Direct bank settlement (T+1 / Instant) via your own Razorpay merchant account, or Pay at Venue at ₹0 online fee',
      },
      {
        feature: 'Walk-in & phone desk sync',
        competitor: 'Requires syncing offline cash/phone bookings against marketplace slots',
        bookturfly: 'One live Postgres calendar with 5-minute UPI checkout holds, caretaker mobile check-in, and nightly cash close',
      },
      {
        feature: 'Customer relationship & attribution',
        competitor: 'Player discovery lives inside the consumer marketplace app',
        bookturfly: 'You own your player list, CSV exports, and source tracking (Google Maps, Instagram, WhatsApp, AI search)',
      },
      {
        feature: 'Google Maps & WhatsApp booking link',
        competitor: 'Sending your own followers to a marketplace can still incur partner fees or show rival venues',
        bookturfly: 'Direct link built specifically for Google Business Profile, Instagram bio, and WhatsApp captain broadcasts',
      },
      {
        feature: 'Best role in a turf stack',
        competitor: 'Paid discovery channel for new arenas and unsold off-peak hours',
        bookturfly: 'Primary direct booking engine, branded website, and daily turf operating console',
      },
    ],
    pricingComponents: [
      {
        title: 'Negotiated venue partner commission',
        tag: 'Varies by agreement',
        detail:
          'Playo does not publish a single fixed commission slab on its website. Venue owners typically negotiate percentage cuts based on city, sport, peak vs off-peak mix, and exclusivity.',
      },
      {
        title: 'Repeat captain leakage',
        tag: 'Hidden compounding cost',
        detail:
          'Even a fair acquisition fee becomes expensive when the exact same neighborhood cricket or 5v5 football captains rebook your turf every week through a percentage-fee checkout.',
      },
      {
        title: 'Player convenience fees & friction',
        tag: 'Checkout conversion',
        detail:
          'Marketplace checkouts often include platform convenience charges and require app logins. On BookTurfly, players book on mobile web in under 30 seconds with 0% BookTurfly fee.',
      },
      {
        title: 'Settlement timing vs direct UPI',
        tag: 'Working capital',
        detail:
          'Instead of waiting on periodic aggregator reconciliations, BookTurfly routes online payments directly through your connected Razorpay merchant account straight to your bank.',
      },
    ],
    volumeScenarios: [
      { label: 'Single-court starter turf', monthlySlots: 60, avgSlotInr: 1000, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Busy floodlit box cricket / 5v5 turf', monthlySlots: 120, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Multi-court weekend arena', monthlySlots: 240, avgSlotInr: 1300, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Public rate card',
        competitor: 'Not publicly standardized; quoted per venue during partner onboarding',
        bookturfly: `Publicly published: ${FLAT_MONTHLY}/month or ${FLAT_ANNUAL}/year (2 months free)`,
      },
      {
        aspect: 'Per-booking platform commission',
        competitor: 'Percentage-based per negotiated venue agreement',
        bookturfly: '0% BookTurfly commission on every online and walk-in booking',
      },
      {
        aspect: 'Payment gateway fee',
        competitor: 'Bundled or deducted per partner settlement terms',
        bookturfly: 'negotiated 0.8% + GST Razorpay partner rate on online checkout (0% BookTurfly markup); ₹0 on Pay at Venue',
      },
      {
        aspect: 'Lock-in or venue exclusivity',
        competitor: 'Check your signed partner contract for exclusivity or notice terms',
        bookturfly: 'No lock-in and no exclusivity; cancel anytime and run alongside discovery apps if you wish',
      },
    ],
    migrationSteps: [
      {
        title: 'Publish your direct turf website in 48 hours',
        detail:
          'Create unlimited free drafts on BookTurfly, add your courts, photos, and weekday vs floodlight pricing, and launch your clean mobile booking link.',
      },
      {
        title: 'Point Google Maps, Instagram, and QR standees to your own URL',
        detail:
          'Update your Google Business Profile booking button and counter QR code so local searchers book directly at 0% commission instead of landing on an aggregator directory.',
      },
      {
        title: 'Move Friday-to-Sunday regular captains via WhatsApp',
        detail:
          'Share your live open-slot message in regular captain groups. Regulars prefer faster mobile web checkout with zero app install.',
      },
      {
        title: 'Keep Playo selectively for unsold off-peak discovery',
        detail:
          'You do not have to delete Playo on Day 1. Use it selectively where new player discovery pays for itself while keeping your prime repeat volume at a flat ₹1,499/month.',
      },
    ],
    vsFaqs: [
      {
        question: 'Do I have to leave Playo completely to use BookTurfly?',
        answer:
          'No. Many Indian turf owners run a hybrid setup: they route Google Maps, Instagram, WhatsApp regulars, and counter QR traffic through BookTurfly at 0% commission while keeping Playo open selectively for unsold weekday off-peak discovery.',
      },
      {
        question: 'What commission does Playo charge turf owners?',
        answer:
          'Playo does not publish a single public commission rate card; partner terms vary by city, sport, venue size, and individual negotiation. You can enter your exact contract percentage in our calculator above to compare it against BookTurfly flat ₹1,499/month pricing.',
      },
      {
        question: 'How fast does BookTurfly break even compared with percentage commissions?',
        answer:
          'At a ₹1,200 average slot and an illustrative 10% partner fee (₹120 per booking), just 13 direct bookings per month covers BookTurfly flat ₹1,499/month plan. At an illustrative 15% fee, break-even is 9 bookings per month.',
      },
      {
        question: 'Does BookTurfly handle box cricket and multi-court split pitches?',
        answer:
          'Yes. You can configure multiple courts, weekday morning vs evening floodlight pricing tiers, 5-minute Postgres holds, and walk-in cash + UPI tracking from one mobile console.',
      },
      {
        question: 'Are there any hidden payment gateway markups on BookTurfly?',
        answer:
          'No. BookTurfly takes 0% booking commission and 0% payment markup. Online UPI/card checkouts go through your connected Razorpay merchant account at the negotiated 0.8% + GST Razorpay partner rate, and Pay at Venue carries ₹0 online fee.',
      },
    ],
    pricingFaqs: [
      {
        question: 'Is Playo pricing fixed for all Indian sports venues?',
        answer:
          'No. Playo venue partner commissions and onboarding packages vary by city, sport category, and negotiation. Always verify the exact rate and settlement cycle in your partner agreement.',
      },
      {
        question: 'Why does percentage pricing hurt high-occupancy turfs?',
        answer:
          'When your venue grows from 60 to 200 monthly slots through word of mouth and Google Maps reviews, a percentage model grows your monthly cost proportionally even on repeat players you acquired yourself. A flat subscription stays ₹1,499/month at every volume.',
      },
      {
        question: 'What is included in BookTurfly ₹1,499/month plan?',
        answer:
          'Your own branded booking website (subdomain or custom domain), live slot calendar with 5-minute holds, walk-in caretaker desk, cash and expense ledger, direct Razorpay UPI setup, Pay at Venue, and traffic source attribution.',
      },
      {
        question: 'Is there an annual discount on BookTurfly?',
        answer:
          `Yes. Annual billing is ${FLAT_ANNUAL}/year (2 months free compared with 12 monthly payments), working out to ${FLAT_ANNUAL_EQUIV}/month with 0% booking commission.`,
      },
      {
        question: 'Can I preview my turf site before paying?',
        answer:
          'Yes. You can test the interactive preview right on BookTurfly and create unlimited free venue drafts before publishing live.',
      },
    ],
  },
  hudle: {
    slug: 'hudle',
    name: 'Hudle',
    vsPath: '/vs/hudle',
    pricingPath: '/hudle-pricing',
    vsTitle: 'BookTurfly vs Hudle for Turf Owners (Flat ₹1,499/mo vs Commission)',
    vsHeadlinePrefix: 'BookTurfly vs Hudle for Indian ',
    vsHeadlineItalic: 'turf owners.',
    vsDescription:
      'Fair 2026 comparison of BookTurfly flat-fee turf booking software (₹1,499/mo, 0% commission) vs Hudle venue partnerships. Note: Hudle partner terms vary by venue negotiation.',
    vsKeywords: [
      'BookTurfly vs Hudle',
      'Hudle alternative India',
      'Hudle vs BookTurfly turf software',
      'zero commission turf booking software India',
      'turf booking website India',
    ],
    pricingTitle: 'Hudle Pricing for Turf Owners in India (2026 Cost Guide & Calculator)',
    pricingHeadlinePrefix: 'Hudle pricing for turf owners: ',
    pricingHeadlineItalic: 'cost math & break-even.',
    pricingDescription:
      'Transparent breakdown of how Hudle venue partner fee models compare against BookTurfly published flat ₹1,499/month pricing (0% commission). Note: Hudle terms vary by venue negotiation.',
    pricingKeywords: [
      'Hudle pricing for turf owners',
      'Hudle commission rate India',
      'Hudle partner fees turf',
      'Hudle alternative flat fee',
      'zero commission turf booking India',
    ],
    termsDisclaimer:
      'Transparency note: Hudle does not publish one standardized venue commission table publicly. Partner commission percentages, subscription components, and payout schedules vary by city, sport, venue scale, and individual negotiation. All percentage rows below are illustrative; enter your exact partner rate in the calculator to evaluate your venue.',
    calculatorHint:
      'Hudle venue terms vary by negotiation. Enter your exact partner % rate and monthly booking volume.',
    defaultBookings: 100,
    defaultAverage: 1200,
    defaultCommission: 12,
    vsHeroSummary:
      'Hudle offers marketplace discovery, events, and partner management across Indian cities. BookTurfly focuses purely on giving your turf its own branded direct booking website, conflict-free calendar, and direct Razorpay UPI settlement for a transparent flat ₹1,499/month with 0% BookTurfly booking commission.',
    pricingHeroSummary:
      'Compare variable percentage partner fees against BookTurfly published flat ₹1,499/month subscription across single-court box cricket turfs and busy multi-court arenas.',
    whereCompetitorFits: [
      'Newly opened arenas seeking marketplace visibility, corporate sports events, or community tournaments.',
      'Filling non-prime daytime slots where paying a third-party discovery fee generates incremental occupancy.',
      'Venues that want an additional consumer app listing alongside their own direct website.',
    ],
    whereBookTurflyFits: [
      'Eliminating recurring percentage fees on direct bookings from Google Maps, Instagram, WhatsApp, and regulars.',
      'Giving your turf a standalone website (yourturf.bookturfly.in or custom domain) free from competing venue listings.',
      'Receiving online UPI and card funds straight into your own bank via Razorpay (0% BookTurfly markup; ₹0 Pay at Venue).',
      'Running one mobile-first caretaker console for online holds, walk-in cash, balance collection, and nightly drawer close.',
    ],
    comparisonRows: [
      {
        feature: 'Pricing model',
        competitor: 'Partner commission / custom venue terms that vary by city, sport, and negotiation',
        bookturfly: `Published flat ${FLAT_MONTHLY}/month (${FLAT_ANNUAL}/year, ${FLAT_ANNUAL_EQUIV}/mo) with 0% booking commission`,
      },
      {
        feature: 'Monthly cost at 120 slots (₹1,200 avg)',
        competitor: 'Scales with gross bookings (e.g. ₹14,400/mo at an illustrative 10% rate or ₹21,600/mo at 15%)',
        bookturfly: `${FLAT_MONTHLY}/month flat with zero extra commission as occupancy rises`,
      },
      {
        feature: 'Branded booking website',
        competitor: 'Listing inside a multi-venue sports discovery ecosystem',
        bookturfly: 'Your own branded booking portal and custom domain with 8 stadium-ready templates',
      },
      {
        feature: 'Bank settlement & UPI flow',
        competitor: 'Processed via marketplace checkout and settled per partner payout terms',
        bookturfly: 'Direct to your bank (T+1 / Instant) via your connected Razorpay merchant account + Pay at Venue fallback',
      },
      {
        feature: 'Slot locking & walk-in desk',
        competitor: 'Partner tools paired with marketplace inventory management',
        bookturfly: '5-minute Postgres atomic slot holds + role-restricted caretaker walk-in and nightly cash closing',
      },
      {
        feature: 'Player database & marketing attribution',
        competitor: 'Built primarily around marketplace player accounts',
        bookturfly: 'Full access to your customer records, CSV export, and source analytics (Google Maps, WhatsApp, Instagram, AI)',
      },
      {
        feature: 'WhatsApp & Google Maps direct funnel',
        competitor: 'Routing your own regulars through a marketplace risks ongoing commission on repeat play',
        bookturfly: 'Built specifically to convert Google Business Profile clicks and WhatsApp captains at 0% commission',
      },
      {
        feature: 'Best fit',
        competitor: 'Incremental marketplace discovery and community sports events',
        bookturfly: 'Owned direct booking website and zero-commission daily venue operating system',
      },
    ],
    pricingComponents: [
      {
        title: 'Custom venue partner rate',
        tag: 'Negotiated per venue',
        detail:
          'Hudle partner terms vary across cities, sports, and multi-court agreements rather than following one public flat table. Review your effective % deducted per ₹1,000 booked.',
      },
      {
        title: 'Growth tax on busy weekends',
        tag: 'Scales with revenue',
        detail:
          'As your floodlit Friday, Saturday, and Sunday nights fill up, percentage commissions climb automatically every month, whereas BookTurfly stays flat at ₹1,499/month.',
      },
      {
        title: 'Repeat customer acquisition cost',
        tag: 'Margin leak',
        detail:
          'Paying a discovery cut once for a new team makes sense; paying the same percentage on their 2nd through 40th weekly game drains ₹1.5 lakh to ₹3+ lakh per year.',
      },
      {
        title: 'Gateway vs platform fees',
        tag: 'Clean separation',
        detail:
          'BookTurfly separates software (₹1,499/mo flat, 0% commission) from payment processing (negotiated 0.8% + GST Razorpay partner rate on online checkouts, ₹0 for Pay at Venue).',
      },
    ],
    volumeScenarios: [
      { label: 'Single-court neighborhood turf', monthlySlots: 60, avgSlotInr: 1000, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Active floodlit box cricket / football arena', monthlySlots: 120, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Busy 2-court sports complex', monthlySlots: 240, avgSlotInr: 1300, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Pricing transparency',
        competitor: 'Quoted directly during venue onboarding; varies by venue negotiation',
        bookturfly: `Published flat rate: ${FLAT_MONTHLY}/month or ${FLAT_ANNUAL}/year (2 months free)`,
      },
      {
        aspect: 'Commission on direct bookings',
        competitor: 'Depends on negotiated partner terms and booking channel',
        bookturfly: '0% BookTurfly commission on every booking',
      },
      {
        aspect: 'Online payment settlement',
        competitor: 'Marketplace settlement schedule per partner contract',
        bookturfly: 'Direct bank payout via your Razorpay merchant account (negotiated 0.8% + GST partner rate) or free Pay at Venue',
      },
      {
        aspect: 'Contract flexibility',
        competitor: 'Depends on individual venue agreement',
        bookturfly: 'Month-to-month or annual with zero exclusivity; keep marketplaces for off-peak if helpful',
      },
    ],
    migrationSteps: [
      {
        title: 'Build your venue site draft free and launch in 48 hours',
        detail:
          'Add your courts, floodlight timings, photos, and weekday/weekend rate cards on BookTurfly, then connect Razorpay or start immediately with Pay at Venue.',
      },
      {
        title: 'Switch Google Business Profile and social bios to your direct link',
        detail:
          'Capture high-intent "turf near me" Google Maps searches straight onto your own 0% commission booking calendar.',
      },
      {
        title: 'Put a booking QR code at your reception gate',
        detail:
          'Every team finishing a match scans your counter standee to lock next week directly on mobile web with 5-minute UPI holds.',
      },
      {
        title: 'Use marketplaces only for unsold daytime slots',
        detail:
          'Keep your prime evening and weekend revenue 100% direct while optionally using discovery apps only where pitches would otherwise stay empty.',
      },
    ],
    vsFaqs: [
      {
        question: 'Can I use BookTurfly alongside Hudle?',
        answer:
          'Yes. There is no exclusivity on BookTurfly. Many owners route Google Maps, Instagram, WhatsApp regulars, and walk-ins through BookTurfly at 0% commission while keeping discovery channels only for hard-to-fill weekday daytime slots.',
      },
      {
        question: 'How much commission does Hudle charge venue partners?',
        answer:
          'Hudle partner terms and commissions vary by city, sport, and individual venue negotiation rather than a single public rate card. Enter your own partner rate in the calculator above to compare it against BookTurfly flat ₹1,499/month pricing.',
      },
      {
        question: 'How many direct bookings cover BookTurfly ₹1,499/month fee?',
        answer:
          'At a ₹1,200 average slot and an illustrative 10% partner fee, 13 bookings/month covers the entire ₹1,499 subscription. Every booking beyond that saves ₹120 directly.',
      },
      {
        question: 'Does BookTurfly work for caretakers on basic Android phones?',
        answer:
          'Yes. Staff log walk-in cash bookings, check in QR passes, record balance payments, and submit the 3-minute nightly cash close right from Chrome on any basic Android smartphone.',
      },
      {
        question: 'Who owns the customer phone numbers on BookTurfly?',
        answer:
          'You do. Your venue dashboard gives you full access to booking history, traffic source attribution, and customer CSV exports.',
      },
    ],
    pricingFaqs: [
      {
        question: 'Does Hudle publish fixed pricing for Indian turf owners?',
        answer:
          'Hudle venue partner agreements are typically negotiated per venue depending on city, sport, and volume. Check your partner contract for your exact percentage and payout cycle, then model it in the calculator above.',
      },
      {
        question: 'How much can a single-court turf save by moving direct bookings to BookTurfly?',
        answer:
          'At 120 monthly slots averaging ₹1,200 (₹1,44,000/mo gross), an illustrative 10% to 15% commission equals ₹14,400 to ₹21,600/month. Moving those slots to BookTurfly flat ₹1,499/month keeps ₹1.54 lakh to ₹2.41 lakh per year in your bank account.',
      },
      {
        question: 'Are Razorpay gateway fees separate from BookTurfly ₹1,499/month?',
        answer:
          'Yes, transparently separated: BookTurfly takes 0% booking commission and 0% payment markup. Online UPI/card transactions processed through your Razorpay merchant account carry the negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard). Pay at Venue has ₹0 online fee.',
      },
      {
        question: 'Does BookTurfly charge more when I add a second court or floodlight rates?',
        answer:
          'No per-booking fee is ever added. Your venue site supports multi-court calendars, weekday vs weekend pricing tiers, and unlimited venue drafts before you publish.',
      },
      {
        question: 'How quickly can I go live with my own turf booking website?',
        answer:
          'Most venues publish their branded booking link and live calendar within 48 hours, with direct onboarding assistance available by phone or WhatsApp.',
      },
    ],
  },
};

export function getCompetitorProfile(slug: string): CompetitorProfile | undefined {
  return COMPETITOR_PROFILES[slug as CompetitorSlug];
}

export function getPeerCompetitors(currentSlug: CompetitorSlug): CompetitorProfile[] {
  return COMPETITOR_SLUGS.filter((slug) => slug !== currentSlug).map(
    (slug) => COMPETITOR_PROFILES[slug]
  );
}
