import { BRAND_CONFIG } from '@/config/brand';
import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

export const COMPETITOR_SLUGS = [
  'playo',
  'hudle',
  'district-play',
  'turftown',
  'turf-captain',
  'playzo',
] as const;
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
  pricingPath: string;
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

const SHOW_PUBLIC_PRICING = BRAND_CONFIG.showPublicPricing;
const FLAT_MONTHLY = formatInr(SITE_CONFIG.pricePerMonth);
const FLAT_ANNUAL = formatInr(SITE_CONFIG.annualPrice);
const FLAT_ANNUAL_EQUIV = formatInr(annualMonthlyEquivalent());

export const COMPETITOR_PROFILES: Record<CompetitorSlug, CompetitorProfile> = {
  playo: {
    slug: 'playo',
    name: 'Playo',
    vsPath: '/vs/playo',
    pricingPath: '/playo-pricing',
    vsTitle: 'BookTurfly vs Playo (0% Commission Software)',
    vsHeadlinePrefix: 'BookTurfly vs Playo for Indian ',
    vsHeadlineItalic: 'turf owners.',
    vsDescription:
      'Fair 2026 comparison of BookTurfly flat-fee software (flat 0%-commission plan, 0% fee) vs Playo commissions. Playo partner terms vary by venue negotiation.',
    vsKeywords: [
      'BookTurfly vs Playo',
      'Playo alternative for turf owners',
      'Playo vs direct turf booking website',
      'zero commission turf booking software India',
      'box cricket booking portal India',
    ],
    pricingTitle: 'Playo Pricing for Turf Owners vs 0% Commission Flat Software',
    pricingHeadlinePrefix: 'Playo pricing for turf owners: ',
    pricingHeadlineItalic: 'what you actually pay.',
    pricingDescription:
      'Compare Playo venue partner commission math (terms vary by venue) against BookTurfly flat 0%-commission zero-commission turf booking software.',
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
      'Playo is a popular consumer discovery app that helps new venues find first-time players. BookTurfly is your own branded turf booking website and operations desk for a flat 0%-commission with 0% BookTurfly commission so repeat captains and Google Maps visitors never cost you a percentage cut.',
    pricingHeroSummary:
      'Before signing or renewing a partner agreement, model what percentage-based marketplace pricing costs at 60, 120, or 240 monthly turf slots compared with a published flat 0%-commission subscription.',
    whereCompetitorFits: [
      'Launching a brand-new turf in a metro city that needs third-party player discovery during Months 1 to 3.',
      'Filling unsold Tuesday or Wednesday daytime hours where paying an acquisition cut beats leaving a pitch empty.',
      'Reaching solo players looking to join community games or drop-in sessions inside a consumer sports app.',
    ],
    whereBookTurflyFits: [
      'Turning Google Business Profile, Instagram bio, and WhatsApp repeat captains into 0% commission direct bookings.',
      'Running your own branded site (yourturf.bookturfly.in or a custom domain) with zero rival venues shown beside your courts.',
      'Keeping direct bank payouts via your own Razorpay account (0% BookTurfly fee; custom partner rates discussed during onboarding; ₹0 Pay at Venue).',
      'Preventing Friday-night clashes with 5-minute Postgres holds, multi-court rules, and a caretaker walk-in cash register.',
    ],
    comparisonRows: [
      {
        feature: 'Pricing structure',
        competitor: 'Marketplace partner model; venue commission & terms vary by city, sport, and negotiation',
        bookturfly: SHOW_PUBLIC_PRICING ? `Published flat ${FLAT_MONTHLY}/month (${FLAT_ANNUAL}/year, ${FLAT_ANNUAL_EQUIV}/mo) with 0% booking commission` : 'Custom flat plan with 0% booking commission',
      },
      {
        feature: 'Cost on 100 repeat bookings (₹1,200 avg)',
        competitor: 'Scales with turnover (e.g. ₹12,000/mo at an illustrative 10% rate or ₹18,000/mo at 15%)',
        bookturfly: SHOW_PUBLIC_PRICING ? `${FLAT_MONTHLY}/month flat regardless of whether you sell 50 or 400 slots` : 'Fixed flat plan regardless of whether you sell 50 or 400 slots',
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
        bookturfly: SHOW_PUBLIC_PRICING ? `Publicly published: ${FLAT_MONTHLY}/month or ${FLAT_ANNUAL}/year (2 months free)` : 'Custom flat monthly or annual plan discussed during onboarding',
      },
      {
        aspect: 'Per-booking platform commission',
        competitor: 'Percentage-based per negotiated venue agreement',
        bookturfly: '0% BookTurfly commission on every online and walk-in booking',
      },
      {
        aspect: 'Payment gateway fee',
        competitor: 'Bundled or deducted per partner settlement terms',
        bookturfly: 'Custom Razorpay partner rates discussed during onboarding (0% BookTurfly markup); ₹0 on Direct UPI ID & Pay at Venue',
      },
      {
        aspect: 'Lock-in or venue exclusivity',
        competitor: 'Check your signed partner contract for exclusivity or notice terms',
        bookturfly: 'No lock-in and no exclusivity; cancel anytime and run alongside discovery apps if you wish',
      },
    ],
    migrationSteps: [
      {
        title: 'Publish your direct turf website in 2-3 hours',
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
          'You do not have to delete Playo on Day 1. Use it selectively where new player discovery pays for itself while keeping your prime repeat volume at a flat 0%-commission.',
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
          'Playo does not publish a single public commission rate card; partner terms vary by city, sport, venue size, and individual negotiation. You can enter your exact contract percentage in our calculator above to compare it against BookTurfly flat 0%-commission pricing.',
      },
      {
        question: 'How fast does BookTurfly break even compared with percentage commissions?',
        answer:
          'At a ₹1,200 average slot and an illustrative 10% partner fee (₹120 per booking), just 13 direct bookings per month covers BookTurfly flat 0%-commission plan. At an illustrative 15% fee, break-even is 9 bookings per month.',
      },
      {
        question: 'Does BookTurfly handle box cricket and multi-court split pitches?',
        answer:
          'Yes. You can configure multiple courts, weekday morning vs evening floodlight pricing tiers, 5-minute Postgres holds, and walk-in cash + UPI tracking from one mobile console.',
      },
      {
        question: 'Are there any hidden payment gateway markups on BookTurfly?',
        answer:
          'No. BookTurfly takes 0% booking commission and 0% payment markup. Online UPI/card checkouts go through your connected Razorpay merchant account at custom partner rates discussed during onboarding, and Direct UPI ID / Pay at Venue carries ₹0 online fee.',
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
          'When your venue grows from 60 to 200 monthly slots through word of mouth and Google Maps reviews, a percentage model grows your monthly cost proportionally even on repeat players you acquired yourself. A flat subscription stays flat 0%-commission plan at every volume.',
      },
      {
        question: 'What is included in BookTurfly flat 0%-commission plan plan?',
        answer:
          'Your own branded booking website (subdomain or custom domain), live slot calendar with 5-minute holds, walk-in caretaker desk, cash and expense ledger, direct Razorpay UPI setup, Pay at Venue, and traffic source attribution.',
      },
      {
        question: 'Is there an annual discount on BookTurfly?',
        answer:
          SHOW_PUBLIC_PRICING ? `Yes. Annual billing is ${FLAT_ANNUAL}/year (2 months free compared with 12 monthly payments), working out to ${FLAT_ANNUAL_EQUIV}/month with 0% booking commission.` : 'Yes. Both monthly and annual flat plans are available on onboarding with 0% booking commission.',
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
    vsTitle: 'BookTurfly vs Hudle (0% Commission Turf Software)',
    vsHeadlinePrefix: 'BookTurfly vs Hudle for Indian ',
    vsHeadlineItalic: 'turf owners.',
    vsDescription:
      'Compare BookTurfly flat-fee turf booking software (flat 0%-commission plan, 0% fee) vs Hudle partnerships. Hudle venue terms vary by negotiation.',
    vsKeywords: [
      'BookTurfly vs Hudle',
      'Hudle alternative India',
      'Hudle vs BookTurfly turf software',
      'zero commission turf booking software India',
      'turf booking website India',
    ],
    pricingTitle: 'Hudle Pricing for Turf Owners vs 0% Commission Flat Software',
    pricingHeadlinePrefix: 'Hudle pricing for turf owners: ',
    pricingHeadlineItalic: 'cost math & break-even.',
    pricingDescription:
      'See how Hudle venue partner fee models compare against BookTurfly published flat 0%-commission plan pricing (0% fee). Hudle terms vary by venue.',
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
      'Hudle offers marketplace discovery, events, and partner management across Indian cities. BookTurfly focuses purely on giving your turf its own branded direct booking website, conflict-free calendar, and direct Razorpay UPI settlement for a transparent flat 0%-commission with 0% BookTurfly booking commission.',
    pricingHeroSummary:
      'Compare variable percentage partner fees against BookTurfly published flat 0%-commission subscription across single-court box cricket turfs and busy multi-court arenas.',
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
        bookturfly: SHOW_PUBLIC_PRICING ? `Published flat ${FLAT_MONTHLY}/month (${FLAT_ANNUAL}/year, ${FLAT_ANNUAL_EQUIV}/mo) with 0% booking commission` : 'Custom flat plan with 0% booking commission',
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
          'As your floodlit Friday, Saturday, and Sunday nights fill up, percentage commissions climb automatically every month, whereas BookTurfly stays flat with 0% commission.',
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
          'BookTurfly separates software (0%-commission flat, 0% commission) from payment processing (custom Razorpay partner rates discussed during onboarding, ₹0 for Direct UPI ID & Pay at Venue).',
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
        bookturfly: 'Direct bank payout via your Razorpay merchant account (custom partner rates discussed on onboarding) or free Pay at Venue',
      },
      {
        aspect: 'Contract flexibility',
        competitor: 'Depends on individual venue agreement',
        bookturfly: 'Month-to-month or annual with zero exclusivity; keep marketplaces for off-peak if helpful',
      },
    ],
    migrationSteps: [
      {
        title: 'Build your venue site draft free and launch in 2-3 hours',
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
          'Hudle partner terms and commissions vary by city, sport, and individual venue negotiation rather than a single public rate card. Enter your own partner rate in the calculator above to compare it against BookTurfly flat 0%-commission pricing.',
      },
      {
        question: 'How many direct bookings cover BookTurfly flat 0%-commission plan fee?',
        answer:
          'At a ₹1,200 average slot and an illustrative 10% partner fee, 13 bookings/month covers the entire flat-fee subscription. Every booking beyond that saves ₹120 directly.',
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
          'At 120 monthly slots averaging ₹1,200 (₹1,44,000/mo gross), an illustrative 10% to 15% commission equals ₹14,400 to ₹21,600/month. Moving those slots to BookTurfly flat 0%-commission keeps ₹1.54 lakh to ₹2.41 lakh per year in your bank account.',
      },
      {
        question: 'Are Razorpay gateway fees separate from BookTurfly flat 0%-commission plan?',
        answer:
          'Yes, transparently separated: BookTurfly takes 0% booking commission and 0% payment markup. Online UPI/card transactions processed through your Razorpay merchant account carry custom partner rates discussed during onboarding. Direct UPI ID & Pay at Venue have ₹0 online fee.',
      },
      {
        question: 'Does BookTurfly charge more when I add a second court or floodlight rates?',
        answer:
          'No per-booking fee is ever added. Your venue site supports multi-court calendars, weekday vs weekend pricing tiers, and unlimited venue drafts before you publish.',
      },
      {
        question: 'How quickly can I go live with my own turf booking website?',
        answer:
          'Most venues publish their branded booking link and live calendar same-day (2-3 hours) using Pay at Venue, with Razorpay UPI onboarding running in parallel and direct founder support by phone or WhatsApp.',
      },
    ],
  },

  'district-play': {
    slug: 'district-play',
    name: 'District Play',
    vsPath: '/vs/district-play',
    pricingPath: '/district-play-pricing',
    vsTitle: 'BookTurfly vs District Play (0% Commission)',
    vsHeadlinePrefix: 'BookTurfly vs District Play: ',
    vsHeadlineItalic: 'keep repeat players direct.',
    vsDescription:
      'Compare District Play marketplace fees against BookTurfly flat 0%-commission plan direct turf website, 5-min UPI holds, and caretaker cash desk.',
    vsKeywords: [
      'BookTurfly vs District Play',
      'District Play alternative for turf owners',
      'District Play turf commission India',
      'zero commission turf booking website',
    ],
    pricingTitle: 'District Play Pricing vs 0% Commission Flat Software',
    pricingHeadlinePrefix: 'District Play pricing',
    pricingHeadlineItalic: 'vs flat 0%-commission direct software.',
    pricingDescription:
      'Model District Play venue partner commissions and convenience fees against BookTurfly flat 0%-commission zero-commission turf booking software.',
    pricingKeywords: [
      'District Play pricing for turf owners',
      'District Play venue commission',
      'Zomato District Play turf fees',
      'zero commission turf software India',
    ],
    termsDisclaimer:
      'District Play partner commissions, payout timelines, and customer convenience fees are set by individual venue negotiation rather than a single public rate card and may change over time. Verify your own partner agreement and enter your actual rate in the calculator below.',
    calculatorHint:
      'Enter your venue\'s monthly slots, average rate, and your negotiated partner commission to compare against BookTurfly flat 0%-commission.',
    defaultBookings: 120,
    defaultAverage: 1300,
    defaultCommission: 12,
    vsHeroSummary:
      'District Play brings large consumer app visibility in metros, while BookTurfly gives your turf its own branded booking website, 0% commission direct UPI payouts, and daily caretaker cash desk for a flat 0%-commission.',
    pricingHeroSummary:
      'Paying per-booking marketplace cuts on repeat neighborhood squads adds up quickly across prime evening hours. Use our honest fee calculator below to see how much stays in your bank when direct slots run on BookTurfly.',
    whereCompetitorFits: [
      'Reaching brand-new metro players browsing a dining and events super-app for weekend activities.',
      'Listing hard-to-fill weekday morning or afternoon off-peak hours for incremental discovery.',
    ],
    whereBookTurflyFits: [
      'Turning Google Maps searchers, Instagram followers, and regular WhatsApp groups into 0% commission direct bookings.',
      'Running one live Postgres calendar across online UPI slots, phone holds, walk-ins, combined 5v5/7v7 pitches, and caretaker cash handovers.',
      'Direct Razorpay settlement to your own bank account (0% BookTurfly commission; custom partner rates discussed during onboarding).',
    ],
    comparisonRows: [
      {
        feature: 'Commercial model',
        competitor: 'Marketplace commission / partner fee structure (varies by agreement)',
        bookturfly: `Flat ${FLAT_MONTHLY}/month (1-3 courts) or ${FLAT_ANNUAL}/year (${FLAT_ANNUAL_EQUIV}/mo) · 0% booking commission`,
      },
      {
        feature: 'Your own branded booking domain',
        competitor: 'Venue profile inside a shared consumer app alongside nearby rival turfs',
        bookturfly: 'Dedicated yourturf.bookturfly.in or custom domain (book.yourturf.in) with zero competitor ads',
      },
      {
        feature: 'Booking speed & checkout holds',
        competitor: 'App-driven consumer checkout flow',
        bookturfly: '3-tap mobile web checkout (no app download) + 5-minute atomic Postgres UPI hold',
      },
      {
        feature: 'Walk-in desk & cash accountability',
        competitor: 'Focused on online marketplace discovery',
        bookturfly: 'Unified calendar (Online, Walk-in, Phone, Blocked) + caretaker cash handover + amount-locked balance UPI QR',
      },
      {
        feature: 'Customer ownership',
        competitor: 'Platform-managed consumer account relationship',
        bookturfly: 'Full player CRM, WhatsApp opt-ins, traffic attribution, and CSV exports owned by your venue',
      },
    ],
    pricingComponents: [
      {
        title: 'Negotiated venue partner commission',
        tag: 'Varies by city & contract',
        detail:
          'Consumer marketplaces typically charge a percentage of each booked slot value or structure promotional discounts in your partner agreement.',
      },
      {
        title: 'Repeat squad leakage',
        tag: 'Compounds monthly',
        detail:
          'When regular teams re-book through a marketplace every Friday instead of your own link, every repeat match incurs recurring commission.',
      },
      {
        title: 'BookTurfly flat SaaS subscription',
        tag: SHOW_PUBLIC_PRICING ? `${FLAT_MONTHLY}/mo flat (1-3 courts)` : '0% booking commission (1-3 courts)',
        detail:
          SHOW_PUBLIC_PRICING ? 'Zero booking commission. Growth (4-9 courts, up to 3 venues) is ₹2,499/mo; Enterprise adds ₹500/court above 9 (capped at ₹9,999/mo).' : 'Zero booking commission across Single Venue, Growth, and Enterprise tiers; custom flat pricing discussed on onboarding.',
      },
    ],
    volumeScenarios: [
      { label: 'Single Turf (100 slots/mo)', monthlySlots: 100, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Busy Metro Box Cricket (180 slots/mo)', monthlySlots: 180, avgSlotInr: 1400, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Multi-Court Arena (300 slots/mo)', monthlySlots: 300, avgSlotInr: 1500, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Per-booking commission',
        competitor: 'Negotiated per venue agreement; not a single fixed public flat fee',
        bookturfly: 'Published 0% booking commission on every direct slot',
      },
      {
        aspect: 'Monthly software cost',
        competitor: 'Scales up with gross slot volume',
        bookturfly: SHOW_PUBLIC_PRICING ? 'Fixed flat 0%-commission plan (1-3 courts) or ₹2,499/mo (4-9 courts)' : 'Custom flat 0%-commission plan tailored to your court count',
      },
      {
        aspect: 'Payment settlement',
        competitor: 'Marketplace settlement schedule per partner terms',
        bookturfly: 'Direct to venue bank account via Razorpay OAuth (T+1 / Instant) or Pay at Venue',
      },
    ],
    migrationSteps: [
      {
        title: 'Keep your prime hours direct on BookTurfly',
        detail:
          'Publish your branded website same-day (2-3 hours) with Pay at Venue and connect Google Maps and Instagram bio links straight to your live calendar.',
      },
      {
        title: 'Use Tier-1 inbound sync during transition',
        detail:
          'Forward aggregator booking confirmation alerts into BookTurfly so external slots block your calendar automatically with zero double bookings.',
      },
      {
        title: 'Convert repeat teams at the gate',
        detail:
          'Place your BookTurfly counter QR standee at reception so every squad scans to lock next week directly with 0% commission.',
      },
    ],
    vsFaqs: [
      {
        question: 'Can I stay listed on District Play while launching BookTurfly?',
        answer:
          'Yes. BookTurfly has zero exclusivity. Many turf owners use aggregators strictly for weekday off-peak discovery while routing all Google Maps, Instagram, WhatsApp, and repeat evening bookings through their own BookTurfly link at 0% commission.',
      },
      {
        question: 'Does BookTurfly handle late-night box cricket hours past midnight?',
        answer:
          'Yes. BookTurfly supports cross-midnight operating hours (such as 6 AM to 2 AM) with a configurable 2 AM business-day cutoff so nightly cash reconciliation never splits a late-night shift across two dates.',
      },
      {
        question: 'How does BookTurfly prevent double bookings with external apps?',
        answer:
          'You can keep prime hours exclusive to your direct link and use our Tier-1 inbound aggregator sync webhook so external confirmation alerts block the matching slot in Postgres automatically.',
      },
      {
        question: 'Who owns the player phone numbers booked on BookTurfly?',
        answer:
          'You do. Every booking builds your own player CRM with WhatsApp opt-in status, channel attribution (Google Maps, Instagram, WhatsApp), and full CSV export.',
      },
    ],
    pricingFaqs: [
      {
        question: 'How many direct bookings pay for BookTurfly vs a 12% partner fee?',
        answer:
          'At a ₹1,200 slot and a 12% illustrative commission (₹144 per slot), just 11 direct bookings per month covers BookTurfly\'s entire flat 0%-commission plan subscription.',
      },
      {
        question: 'Are online gateway charges included in BookTurfly flat 0%-commission plan?',
        answer:
          'BookTurfly takes 0% booking commission and 0% payment markup. Online UPI/card transactions through your own Razorpay merchant account carry custom partner rates discussed during onboarding. Direct UPI ID & Pay at Venue have ₹0 gateway cost.',
      },
      {
        question: 'What does BookTurfly cost if I run 4 to 9 courts or multiple venues?',
        answer:
          SHOW_PUBLIC_PRICING ? 'Single Venue (1 venue, 1-3 courts) is flat 0%-commission plan (₹14,999/yr). Multi-Venue / Growth (up to 3 venues, 4-9 courts) is ₹2,499/mo (₹24,990/yr). Enterprise adds ₹500/court above 9, capped at ₹9,999/mo.' : 'BookTurfly charges 0% booking commission on every direct slot with custom flat monthly or annual plans sized by court count during onboarding.',
      },
      {
        question: 'How quickly can I publish my branded direct turf link?',
        answer:
          'Most turfs publish same-day (2-3 hours) with Pay at Venue enabled immediately while Razorpay OAuth merchant KYC completes in parallel.',
      },
    ],
  },

  turftown: {
    slug: 'turftown',
    name: 'Turf Town',
    vsPath: '/vs/turftown',
    pricingPath: '/compare/commission-vs-flat-fee',
    vsTitle: 'BookTurfly vs Turf Town (Direct Turf Website)',
    vsHeadlinePrefix: 'BookTurfly vs Turf Town:',
    vsHeadlineItalic: 'own your direct channel across India.',
    vsDescription:
      'Compare Turf Town vs BookTurfly flat 0%-commission turf booking website, 5-minute Postgres UPI holds, combined-pitch locks, and caretaker cash ledger.',
    vsKeywords: [
      'BookTurfly vs Turf Town',
      'Turf Town alternative Chennai Bengaluru',
      'zero commission turf booking software',
      'turf operating system India',
    ],
    pricingTitle: 'Turf Town Pricing vs BookTurfly 0% Commission Flat Software',
    pricingHeadlinePrefix: 'Turf Town pricing',
    pricingHeadlineItalic: 'vs flat-fee BookTurfly software.',
    pricingDescription:
      'Compare marketplace booking cuts vs BookTurfly flat 0%-commission zero-commission direct turf website.',
    pricingKeywords: ['Turf Town commission', 'Turf Town pricing for owners', 'zero commission turf software'],
    termsDisclaimer:
      'Turf Town venue partner terms and commission structures vary by city and individual venue negotiation. Confirm your exact terms in your partner contract and model your numbers in the calculator below.',
    calculatorHint:
      'Plug in your monthly bookings, average hourly turf rate, and partner rate to compare annual take-home.',
    defaultBookings: 110,
    defaultAverage: 1200,
    defaultCommission: 10,
    vsHeroSummary:
      'Turf Town focuses on urban football and community play in select metros like Chennai and Bengaluru, whereas BookTurfly gives any Indian sports arena its own zero-commission booking website and complete front-desk operating system.',
    pricingHeroSummary:
      'Compare percentage-based booking cuts against BookTurfly\'s predictable flat subscription.',
    whereCompetitorFits: [
      'Connecting with urban 5v5 football players in active local Turf Town city communities.',
      'Filling open daytime slots when your venue wants external app discovery.',
    ],
    whereBookTurflyFits: [
      'Direct bookings from Google Maps, Instagram, and WhatsApp at 0% commission.',
      'Multi-sport arenas (box cricket, football, pickleball, badminton) with combined 5v5/7v7 pitch locks and 1-tap monsoon rain credits.',
      'Full caretaker accountability: walk-in logging, QR check-in with amount-locked balance UPI QR, and shift cash handovers.',
    ],
    comparisonRows: [
      {
        feature: 'Pricing model',
        competitor: 'Partner commission / marketplace agreement (varies by venue)',
        bookturfly: SHOW_PUBLIC_PRICING ? `Flat ${FLAT_MONTHLY}/month (1-3 courts) · 0% booking commission` : 'Custom flat plan (1-3 courts) · 0% booking commission',
      },
      {
        feature: 'Branded venue website',
        competitor: 'Shared app venue profile',
        bookturfly: '8 dedicated turf website templates on your own domain + 360° panorama & Google Maps embed',
      },
      {
        feature: 'Combined pitch locking (5v5 + 5v5 = 7v7)',
        competitor: 'Depends on manual slot setup',
        bookturfly: 'Automatic Postgres parent-child court exclusion locks so overlapping 5v5 & 7v7 matches never clash',
      },
      {
        feature: 'Monsoon rain protection',
        competitor: 'Manual cancellations or refund friction',
        bookturfly: '1-tap Rain Pause issuing automatic 14-day reschedule credits with zero cash refund bleed',
      },
    ],
    pricingComponents: [
      {
        title: 'Marketplace booking commission',
        tag: 'Contract-dependent',
        detail: 'Per-booking deductions scale directly with your busiest weekend hours.',
      },
      {
        title: 'BookTurfly flat monthly fee',
        tag: SHOW_PUBLIC_PRICING ? `${FLAT_MONTHLY}/mo` : 'Custom flat plan',
        detail: 'Predictable monthly or annual fee with 0% commission on unlimited direct bookings.',
      },
    ],
    volumeScenarios: [
      { label: 'Single Ground (100 slots/mo)', monthlySlots: 100, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
      { label: '2-Court Arena (200 slots/mo)', monthlySlots: 200, avgSlotInr: 1300, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Commission on repeat teams',
        competitor: 'Per-booking partner fee under agreement',
        bookturfly: '0% booking commission always',
      },
      {
        aspect: 'Direct bank payout',
        competitor: 'Scheduled partner payout cycle',
        bookturfly: 'Direct Razorpay bank settlement (T+1 / Instant) or Pay at Venue',
      },
    ],
    migrationSteps: [
      {
        title: 'Publish your direct site same-day',
        detail: 'Go live in 2-3 hours with Pay at Venue while Razorpay OAuth finishes in parallel.',
      },
      {
        title: 'Link Google Maps Book button',
        detail: 'Point your Google Business Profile directly to your own live calendar.',
      },
    ],
    vsFaqs: [
      {
        question: 'Does BookTurfly work for both Chennai/Bengaluru metros and Tier-2/3 cities?',
        answer:
          'Yes. Because BookTurfly powers your own mobile booking link and Google Maps conversion funnel, it works in every Indian city without waiting for marketplace density.',
      },
      {
        question: 'Can BookTurfly lock two 5v5 pitches together when a 7v7 match books?',
        answer:
          'Yes. Our Postgres combined-pitch exclusion rules lock parent and child courts atomically so overlapping 5v5 and 7v7 bookings can never collide.',
      },
      {
        question: 'How does BookTurfly handle rain cancellations?',
        answer:
          'One tap in your owner calendar pauses wet hours and issues automatic 14-day rain reschedule credits to affected players with zero cash refund loss.',
      },
      {
        question: 'Can caretakers log gate walk-ins and cash handovers on Android?',
        answer:
          'Yes. Caretakers log walk-ins in 2 taps, scan player QR passes with amount-locked balance UPI QRs, and submit shift cash handovers from Chrome on any phone.',
      },
    ],
    pricingFaqs: [
      {
        question: 'What is BookTurfly pricing for multi-court venues?',
        answer:
          SHOW_PUBLIC_PRICING ? '1-3 courts (1 venue) is flat 0%-commission plan; 4-9 courts (up to 3 venues) is ₹2,499/mo; 10+ courts add ₹500/court above 9, capped at ₹9,999/mo.' : 'Plans scale cleanly by venue and court count (Single Venue 1-3 courts, Growth 4-9 courts, Enterprise 10+ courts) with custom onboarding quotes and 0% booking commission.',
      },
      {
        question: 'Does BookTurfly charge any booking commission on repeat matches?',
        answer:
          'Never. BookTurfly takes 0% booking commission on every online UPI slot, phone booking, and walk-in.',
      },
      {
        question: 'What are the online UPI payment charges?',
        answer:
          'Pay at Venue and Direct UPI ID have ₹0 online fee. Direct Razorpay OAuth carries custom partner rates discussed during onboarding settled straight to your bank.',
      },
      {
        question: 'Is there an annual discount or Founding Tier-2/3 plan?',
        answer:
          SHOW_PUBLIC_PRICING ? 'Yes. Annual plans give 2 months free (₹14,999/yr for Core, ₹24,990/yr for Growth), and eligible Tier-2/3 founding single venues can lock ₹11,988/yr (₹999/mo).' : 'Yes. Both monthly and discounted annual billing cycles are available and tailored during onboarding with 0% booking commission.',
      },
    ],
  },

  'turf-captain': {
    slug: 'turf-captain',
    name: 'Turf Captain',
    vsPath: '/vs/turf-captain',
    pricingPath: '/compare/commission-vs-flat-fee',
    vsTitle: 'BookTurfly vs Turf Captain (Direct Turf OS)',
    vsHeadlinePrefix: 'BookTurfly vs Turf Captain: ',
    vsHeadlineItalic: 'direct slots & cash control.',
    vsDescription:
      'Compare Turf Captain vs BookTurfly: 5-min UPI slot holds, 8 turf templates, custom-rate Razorpay UPI & Direct UPI ID, and caretaker cash handovers.',
    vsKeywords: [
      'BookTurfly vs Turf Captain',
      'Turf Captain alternative India',
      'turf management software India',
      'box cricket software India',
    ],
    pricingTitle: 'Turf Captain Pricing vs 0% Commission Flat Software',
    pricingHeadlinePrefix: 'Turf Captain pricing',
    pricingHeadlineItalic: 'vs BookTurfly flat pricing.',
    pricingDescription:
      'Compare turf management plans, direct booking conversion, and payment setup against BookTurfly.',
    pricingKeywords: ['Turf Captain pricing', 'turf software cost India', 'BookTurfly pricing'],
    termsDisclaimer:
      'Software features and subscription quotes for third-party turf tools may vary by plan tier and custom negotiation. Verify current rates directly with the vendor before deciding.',
    calculatorHint:
      'Compare direct booking conversion savings and flat subscription economics for your turf.',
    defaultBookings: 100,
    defaultAverage: 1100,
    defaultCommission: 10,
    vsHeroSummary:
      'While back-office turf apps track schedules internally, BookTurfly pairs a high-converting mobile booking website (with 3-tap checkout, 360° tour, and viral WhatsApp squad invites) with Postgres double-booking locks and caretaker anti-leakage controls.',
    pricingHeroSummary:
      'Transparent, monotonic SaaS pricing starting with 0% commission with zero hidden per-booking cuts.',
    whereCompetitorFits: [
      'Venues evaluating standalone internal scheduling utilities without needing a branded player-facing storefront.',
    ],
    whereBookTurflyFits: [
      'Venues that want both a premium public booking website (custom domain, 8 templates, SEO city visibility) AND an owner/caretaker operations console in one system.',
      'High-volume weekend arenas needing 5-minute active UPI holds, combined 5v5/7v7 court locking, and 1-tap monsoon rain credits.',
      'Owners worried about gate cash skimming: amount-locked balance UPI QR at check-in + nightly shift cash handovers.',
    ],
    comparisonRows: [
      {
        feature: 'Player-facing website & SEO',
        competitor: 'Basic booking link or back-office focus',
        bookturfly: '8 stadium-grade templates, custom domain, dynamic OpenGraph match passes, and 360° panorama embed',
      },
      {
        feature: 'Concurrency & double-booking safety',
        competitor: 'App-level calendar updates',
        bookturfly: 'Postgres time-range exclusion constraints + 5-minute atomic holds + combined-pitch locks',
      },
      {
        feature: 'Payment gateway economics',
        competitor: 'Standard gateway onboarding',
        bookturfly: '2-minute Razorpay OAuth with custom partner rates discussed on onboarding + Direct UPI ID + Pay at Venue',
      },
      {
        feature: 'Caretaker cash anti-leakage',
        competitor: 'Manual register logging',
        bookturfly: 'Who\'s Holding Cash breakdown, dual-control shift handover approval, and 2 AM business-day cutoff',
      },
    ],
    pricingComponents: [
      {
        title: 'BookTurfly Single Venue (1-3 Courts)',
        tag: SHOW_PUBLIC_PRICING ? `${FLAT_MONTHLY}/mo` : 'Custom flat plan',
        detail: 'Includes website, calendar, 5-minute UPI holds, walk-in desk, and daily EOD summary.',
      },
      {
        title: 'BookTurfly Multi-Venue / Growth (4-9 Courts)',
        tag: SHOW_PUBLIC_PRICING ? '₹2,499/mo' : 'Custom multi-court quote',
        detail: 'Up to 3 venues and 9 courts with combined pitch locks, cash handovers, and partner splits.',
      },
    ],
    volumeScenarios: [
      { label: 'Single Turf (100 slots/mo)', monthlySlots: 100, avgSlotInr: 1000, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Multi-Court Arena (220 slots/mo)', monthlySlots: 220, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Monthly pricing transparency',
        competitor: 'Often quote-based by venue size',
        bookturfly: SHOW_PUBLIC_PRICING ? 'Published 3-tier ladder: flat-fee / ₹2,499 / +₹500 per extra court above 9 (capped at ₹9,999)' : 'Custom flat subscription sized by venue and court count (0% commission)',
      },
    ],
    migrationSteps: [
      {
        title: 'Launch same-day with zero downtime',
        detail: 'Configure your courts, day/time price grid, and opening hours in 15 minutes and go live with Pay at Venue.',
      },
    ],
    vsFaqs: [
      {
        question: 'Can BookTurfly replace our WhatsApp + Excel sheet + separate website?',
        answer:
          'Yes. BookTurfly unifies your public booking website, live Postgres slot calendar, walk-in caretaker desk, Razorpay direct UPI payouts, and daily cash closing in one mobile-first platform.',
      },
      {
        question: 'Do players have to download a mobile app to book?',
        answer:
          'No. Players book in 3 taps directly inside Chrome, Safari, or Instagram in-app browsers and receive a live QR match pass plus WhatsApp squad split card.',
      },
      {
        question: 'How does BookTurfly prevent caretaker cash leakage?',
        answer:
          'Every check-in shows an amount-locked balance UPI QR for partial-advance bookings, tracks "Who is Holding Cash" per shift, and requires dual-control owner approval on cash handovers.',
      },
      {
        question: 'Does BookTurfly support 360° turf tours and Google Maps embeds?',
        answer:
          'Yes. Every one of our 8 venue templates embeds your Google Maps location and interactive 360° turf panorama with zero extra API fee.',
      },
    ],
    pricingFaqs: [
      {
        question: 'Is there any setup fee or long-term lock-in on BookTurfly?',
        answer:
          'No. Setup is included at ₹0, and you can cancel before your next billing cycle anytime with full customer CSV exports.',
      },
      {
        question: 'How are multi-court arenas priced on BookTurfly?',
        answer:
          SHOW_PUBLIC_PRICING ? '1-3 courts (1 venue) is flat 0%-commission plan; 4-9 courts (up to 3 venues) is ₹2,499/mo; 10+ courts add ₹500/court above 9, capped at ₹9,999/mo.' : 'Plans scale cleanly by venue and court count (Single Venue 1-3 courts, Growth 4-9 courts, Enterprise 10+ courts) with custom onboarding quotes and 0% booking commission.',
      },
      {
        question: 'What is the payment gateway fee for online UPI?',
        answer:
          'BookTurfly takes 0% commission. Razorpay OAuth carries custom partner rates discussed during onboarding, while Direct UPI ID & Pay at Venue are ₹0.',
      },
      {
        question: 'How fast can we switch from spreadsheets to BookTurfly?',
        answer:
          'Most venues configure courts, day/time price grids, and operating hours in 15 minutes and go live the same day (2-3 hours).',
      },
    ],
  },

  playzo: {
    slug: 'playzo',
    name: 'Playzo',
    vsPath: '/vs/playzo',
    pricingPath: '/compare/commission-vs-flat-fee',
    vsTitle: 'BookTurfly vs Playzo (Flat-Fee Turf OS India)',
    vsHeadlinePrefix: 'BookTurfly vs Playzo:',
    vsHeadlineItalic: 'direct UPI, rain credits, and zero commission.',
    vsDescription:
      'Compare Playzo vs BookTurfly for Indian turfs: walk-in desk sync, dynamic price grid, 5-min UPI holds, and 0% booking commission.',
    vsKeywords: [
      'BookTurfly vs Playzo',
      'Playzo alternative India',
      'zero commission turf booking software',
      'box cricket turf website software',
    ],
    pricingTitle: 'Playzo Pricing vs BookTurfly 0% Commission Flat Software',
    pricingHeadlinePrefix: 'Playzo pricing',
    pricingHeadlineItalic: 'vs BookTurfly transparent tiers.',
    pricingDescription:
      'Compare Playzo vs BookTurfly pricing, payment gateway fees, and caretaker cash controls.',
    pricingKeywords: ['Playzo pricing', 'Playzo vs BookTurfly', 'turf booking software price India'],
    termsDisclaimer:
      'Third-party vendor pricing, feature bundles, and gateway terms vary by plan and individual venue negotiation and can change over time. Always verify current pricing directly with the provider before subscribing.',
    calculatorHint:
      'Model your direct slot revenue and compare flat-fee software economics.',
    defaultBookings: 120,
    defaultAverage: 1200,
    defaultCommission: 10,
    vsHeroSummary:
      'Both platforms help Indian turfs take direct bookings without marketplace commissions. BookTurfly goes deeper on Postgres double-booking safety (5-minute active holds + combined 5v5/7v7 court locking), Razorpay Technology Partner OAuth & ₹0-fee Direct UPI ID, 1-tap monsoon rain credits, and caretaker cash handover accountability.',
    pricingHeroSummary:
      SHOW_PUBLIC_PRICING ? 'Transparent monotonic tiers starting with 0% commission (₹11,988/yr Founding Tier-2/3 lock) with zero booking commission.' : 'Custom flat plans sized to your arena with 0% booking commission from Day 1.',
    whereCompetitorFits: [
      'Single-ground owners seeking a clean direct booking page and simple manual schedule.',
    ],
    whereBookTurflyFits: [
      'Box cricket and football venues running late-night 2 AM shifts, combined 5v5/7v7 pitches, and partial 35% UPI advances.',
      'Owners who need strict caretaker cash accountability (amount-locked balance UPI QR + dual-control cash handover sign-off).',
      'Venues wanting 8 customizable templates, 360° panorama tours, and viral WhatsApp squad IN/OUT RSVP passes.',
    ],
    comparisonRows: [
      {
        feature: 'Unified walk-in & online calendar',
        competitor: 'Weekly schedule grid for online and walk-in slots',
        bookturfly: 'Unified weekly grid (Online, Walk-in, Phone, Blocked) backed by Postgres exclusion constraints + combined-pitch locking',
      },
      {
        feature: 'Day & time price grid',
        competitor: 'Day-of-week and time-band pricing table',
        bookturfly: 'Tap-to-edit day/time ₹ matrix including cross-midnight 11 PM-2 AM bands, always computed server-side',
      },
      {
        feature: 'Checkout & UPI hold protection',
        competitor: 'Direct checkout flow',
        bookturfly: '3-tap thumb-zone mobile flow + 5-minute active hold (+2 min uncontested extension) + custom Razorpay partner rates discussed on onboarding',
      },
      {
        feature: 'Monsoon rain pause & squad growth',
        competitor: 'Standard booking confirmations',
        bookturfly: '1-tap Monsoon Rain-Credit engine (14-day reschedule credits) + interactive Squad IN/OUT RSVP & UPI split cards',
      },
    ],
    pricingComponents: [
      {
        title: 'Single Venue (1-3 Courts)',
        tag: SHOW_PUBLIC_PRICING ? `${FLAT_MONTHLY}/mo · ₹14,999/yr` : '0% booking commission · Custom flat plan',
        detail: SHOW_PUBLIC_PRICING ? 'Founding Tier-2/3 Annual Lock available at ₹11,988/yr (₹999/mo).' : 'Custom monthly or annual flat pricing discussed during onboarding.',
      },
      {
        title: 'Multi-Venue & Chains (4-9 / 10+ Courts)',
        tag: SHOW_PUBLIC_PRICING ? '₹2,499/mo · +₹500/court above 9' : 'Multi-venue & custom fleet quote',
        detail: 'Strictly monotonic ladder capped at ₹9,999/month for large multi-branch arena chains.',
      },
    ],
    volumeScenarios: [
      { label: 'Single Ground (120 slots/mo)', monthlySlots: 120, avgSlotInr: 1200, lowRatePercent: 10, highRatePercent: 15 },
      { label: 'Multi-Court Arena (250 slots/mo)', monthlySlots: 250, avgSlotInr: 1400, lowRatePercent: 10, highRatePercent: 15 },
    ],
    publishedVsNegotiated: [
      {
        aspect: 'Payment gateway rate',
        competitor: 'Standard published gateway fee (~2.0% + GST unless self-negotiated)',
        bookturfly: 'Custom Razorpay partner rates discussed during onboarding via 2-min OAuth + ₹0 Direct UPI ID & Pay at Venue',
      },
    ],
    migrationSteps: [
      {
        title: 'Launch your turf link in 2-3 hours',
        detail: 'Import your court names and time-band rates in minutes, publish with Pay at Venue, and connect Razorpay OAuth in parallel.',
      },
    ],
    vsFaqs: [
      {
        question: 'Does BookTurfly ever change my slot prices automatically?',
        answer:
          'Never. You control every day and time-band rate in your Price Grid, and players see one exact server-verified price the moment they book.',
      },
      {
        question: 'Can I collect a 35% advance via UPI and the balance at the venue?',
        answer:
          'Yes. BookTurfly supports full online UPI, 35% advance online (with amount-locked balance UPI QR at check-in), and Pay at Venue.',
      },
      {
        question: 'How does BookTurfly prevent two teams from booking the same 8 PM Friday slot?',
        answer:
          'Checkout places a 5-minute atomic Postgres hold (plus one conditional +2 minute extension if uncontested) backed by database exclusion constraints and combined-pitch locks.',
      },
      {
        question: 'How many website templates do I get on BookTurfly?',
        answer:
          'You get all 8 customizable venue website templates with adaptive photo framing, 360° panorama viewer, and custom domain support.',
      },
    ],
    pricingFaqs: [
      {
        question: 'How does BookTurfly handle multi-court arenas above 9 courts?',
        answer:
          SHOW_PUBLIC_PRICING ? 'Growth covers up to 3 venues and 9 courts at ₹2,499/mo. Above 9 courts, Enterprise adds ₹500 per extra court per month, capped at ₹9,999/mo regardless of how many branches you add.' : 'Multi-venue and large arena chains get custom flat fleet pricing discussed on onboarding with 0% booking commission across every branch.',
      },
      {
        question: 'What is the Single Venue starting rate?',
        answer:
          SHOW_PUBLIC_PRICING ? 'Single Venue (1 venue, 1-3 courts) is flat 0%-commission plan or ₹14,999/year (2 months free), with a Founding Tier-2/3 Annual Lock at ₹11,988/yr (₹999/mo).' : 'Single Venue plans (1 venue, 1-3 courts) carry 0% booking commission with custom monthly or annual quotes finalized on onboarding.',
      },
      {
        question: 'Are Razorpay gateway rates negotiated lower for BookTurfly venues?',
        answer:
          'Yes. Venues connecting through BookTurfly Razorpay Technology Partner OAuth get custom partner rates discussed during onboarding with 0% BookTurfly markup, or can accept Direct UPI ID & Pay at Venue at ₹0 fee.',
      },
      {
        question: 'Can I cancel without lock-in and export my customer list?',
        answer:
          'Yes. Cancel anytime before your next billing cycle and export your full booking history and customer phone directory as CSV.',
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
