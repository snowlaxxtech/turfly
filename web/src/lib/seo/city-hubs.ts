import { BRAND_CONFIG } from '@/config/brand';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';

export const CITY_HUB_SLUGS = [
  'mumbai',
  'bengaluru',
  'pune',
  'hyderabad',
  'chennai',
  'delhi-ncr',
  'ahmedabad',
  'surat',
  'kolkata',
  'jaipur',
  'kochi',
  'indore',
  'navi-mumbai',
  'thane',
  'nashik',
  'vadodara',
  'nagpur',
  'coimbatore',
  'chandigarh',
  'lucknow',
  'bhopal',
  'visakhapatnam',
  'kalyan-dombivli',
  'mysuru',
] as const;

export type CityHubSlug = (typeof CITY_HUB_SLUGS)[number];

export type CityRegion = 'West' | 'South' | 'North' | 'East' | 'Central';

export const CITY_REGIONS: readonly CityRegion[] = [
  'West',
  'South',
  'North',
  'East',
  'Central',
] as const;

export interface CommissionSavingsExample {
  monthlySlots: number;
  assumedAvgSlotInr: number;
  monthlyGrossInr: number;
  commissionLowPercent: number;
  commissionHighPercent: number;
  monthlyCommissionLowInr: number;
  monthlyCommissionHighInr: number;
  bookTurflyMonthlyInr: number;
  bookTurflyAnnualInr: number;
  monthlySavingsLowInr: number;
  monthlySavingsHighInr: number;
  annualSavingsLowInr: number;
  annualSavingsHighInr: number;
  annualPlanSavingsLowInr: number;
  breakEvenSlotsAt10Percent: number;
  summary: string;
}

export interface CityLaunchStep {
  title: string;
  detail: string;
}

export interface CityFaq {
  question: string;
  answer: string;
}

export interface CityHub {
  slug: CityHubSlug;
  name: string;
  state: string;
  region: CityRegion;
  title: string;
  metaDescription: string;
  keywords: readonly string[];
  heroHeadline: string;
  heroItalicPhrase: string;
  heroSummary: string;
  microMarkets: readonly string[];
  topSports: readonly string[];
  typicalDayRateInr: string;
  typicalPrimeRateInr: string;
  peakWindowNote: string;
  commissionSavingsExample: CommissionSavingsExample;
  launchSteps: readonly [CityLaunchStep, CityLaunchStep, CityLaunchStep];
  faqs: readonly [CityFaq, CityFaq, CityFaq];
}

function buildCommissionSavings(
  cityName: string,
  assumedAvgSlotInr: number,
  monthlySlots = 100
): CommissionSavingsExample {
  const commissionLowPercent = 10;
  const commissionHighPercent = 15;
  const monthlyGrossInr = monthlySlots * assumedAvgSlotInr;
  const monthlyCommissionLowInr = Math.round((monthlyGrossInr * commissionLowPercent) / 100);
  const monthlyCommissionHighInr = Math.round((monthlyGrossInr * commissionHighPercent) / 100);
  const bookTurflyMonthlyInr = SITE_CONFIG.pricePerMonth;
  const bookTurflyAnnualInr = SITE_CONFIG.annualPrice;
  const monthlySavingsLowInr = monthlyCommissionLowInr - bookTurflyMonthlyInr;
  const monthlySavingsHighInr = monthlyCommissionHighInr - bookTurflyMonthlyInr;
  const annualSavingsLowInr = monthlySavingsLowInr * 12;
  const annualSavingsHighInr = monthlySavingsHighInr * 12;
  const annualPlanSavingsLowInr = monthlyCommissionLowInr * 12 - bookTurflyAnnualInr;
  const breakEvenSlotsAt10Percent = Math.ceil(
    bookTurflyMonthlyInr / ((assumedAvgSlotInr * commissionLowPercent) / 100)
  );

  return {
    monthlySlots,
    assumedAvgSlotInr,
    monthlyGrossInr,
    commissionLowPercent,
    commissionHighPercent,
    monthlyCommissionLowInr,
    monthlyCommissionHighInr,
    bookTurflyMonthlyInr,
    bookTurflyAnnualInr,
    monthlySavingsLowInr,
    monthlySavingsHighInr,
    annualSavingsLowInr,
    annualSavingsHighInr,
    annualPlanSavingsLowInr,
    breakEvenSlotsAt10Percent,
    summary: BRAND_CONFIG.showPublicPricing
      ? `At ${monthlySlots} monthly slots averaging ${formatInr(assumedAvgSlotInr)} in ${cityName}, a 10% to 15% marketplace cut costs ${formatInr(monthlyCommissionLowInr)} to ${formatInr(monthlyCommissionHighInr)} every month. BookTurfly's flat ${formatInr(bookTurflyMonthlyInr)}/month subscription keeps ${formatInr(monthlySavingsLowInr)} to ${formatInr(monthlySavingsHighInr)} per month (${formatInr(annualSavingsLowInr)} to ${formatInr(annualSavingsHighInr)} per year) in your bank account.`
      : `At ${monthlySlots} monthly slots averaging ${formatInr(assumedAvgSlotInr)} in ${cityName}, a 10% to 15% marketplace cut costs ${formatInr(monthlyCommissionLowInr)} to ${formatInr(monthlyCommissionHighInr)} every month (${formatInr(monthlyCommissionLowInr * 12)} to ${formatInr(monthlyCommissionHighInr * 12)} per year). BookTurfly charges 0% booking commission with custom flat plans discussed during onboarding.`,
  };
}

export const CITY_HUBS: readonly CityHub[] = [
  {
    slug: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    region: 'West',
    title: 'Turf Booking Software in Mumbai - 0% Commission Website',
    metaDescription:
      'Zero-commission turf booking software for Mumbai box cricket & football arenas. Live slot holds, direct UPI settlement, and flat 0%-commission pricing.',
    keywords: [
      'turf booking software in Mumbai',
      'box cricket booking website Mumbai',
      'zero commission turf management Mumbai',
      'rooftop turf booking system Andheri Malad Powai',
    ],
    heroHeadline: 'Turf booking software built for Mumbai late-night arenas.',
    heroItalicPhrase: 'Mumbai late-night arenas.',
    heroSummary:
      'Run rooftop box cricket and 5v5 football across Andheri, Malad, Powai, Borivali, Thane, and Navi Mumbai on your own booking website. Collect direct UPI into your own bank account at 0% BookTurfly commission for a flat 0%-commission.',
    microMarkets: [
      'Andheri West',
      'Malad',
      'Powai',
      'Borivali',
      'Thane',
      'Navi Mumbai',
    ],
    topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
    typicalDayRateInr: '₹1,000 - ₹1,600/hr',
    typicalPrimeRateInr: '₹1,800 - ₹3,200/hr',
    peakWindowNote:
      'Rooftop and terrace turfs across western suburbs, Thane, and Navi Mumbai see heavy Friday and Saturday box cricket demand from 10 PM to 2 AM alongside 6 AM to 9 AM corporate football slots. During the June to September monsoon, publishing clear rain-reschedule rules and live slot availability prevents constant WhatsApp calls whenever heavy showers hit.',
    commissionSavingsExample: buildCommissionSavings('Mumbai', 1800),
    launchSteps: [
      {
        title: 'Set rooftop hours, midnight slots, and court pricing',
        detail:
          'Configure daytime, evening floodlight, and late-night 10 PM to 2 AM box cricket rates once. Server-side pricing enforces exact slot totals automatically across weekdays and weekends.',
      },
      {
        title: 'Publish your monsoon rain policy and direct UPI gateway',
        detail:
          'Connect your Razorpay merchant account via Technology Partner OAuth so booking money settles straight into your bank (T+1 / Instant) at 0% BookTurfly commission (custom partner rates discussed during onboarding), with Direct UPI ID and Pay-at-Venue options.',
      },
      {
        title: 'Place your link on Google Maps, Instagram, and regular groups',
        detail:
          'Add your branded link (yourname.bookturfly.in or your own domain) to your Google Business Profile and western-suburb captain groups so repeat bookings stop leaking 10% to 15% commission.',
      },
    ],
    faqs: [
      {
        question: 'Can BookTurfly handle late-night 10 PM to 2 AM Mumbai box cricket bookings?',
        answer:
          'Yes. You control operating hours and rate bands per court from your owner console, so evening floodlight and late-night weekend pricing stay accurate while 5-minute UPI holds stop two groups from paying for the same prime hour.',
      },
      {
        question: 'How do Mumbai turf owners manage monsoon rain cancellations without register chaos?',
        answer:
          'Every BookTurfly venue site includes a dedicated policies page where your rain-reschedule and refund rules are clearly displayed before checkout. When heavy rain hits, caretakers can block affected hours in real time so players see updated availability immediately.',
      },
      {
        question: 'Why switch repeat Andheri or Thane teams off commission listing apps?',
        answer:
          'With Mumbai prime slots often priced between ₹1,800 and ₹3,200 per hour, a 10% to 15% marketplace commission takes ₹180 to ₹480 on a single hour even from regular Friday-night squads. Moving just 9 bookings a month onto your direct flat 0%-commission plan site covers the entire flat subscription.',
      },
    ],
  },
  {
    slug: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    region: 'South',
    title: 'Turf Booking Software in Bengaluru - 0% Commission System',
    metaDescription:
      'Turf booking software for Bengaluru 5v5, 7v7 & box cricket arenas. Move repeat corporate teams off commission apps with direct UPI with 0% commission.',
    keywords: [
      'turf booking software in Bengaluru',
      'box cricket booking website Bengaluru',
      'zero commission turf management Bangalore',
      'football turf booking software HSR Whitefield Sarjapur',
    ],
    heroHeadline: 'Zero-commission booking software for Bengaluru multi-court turfs.',
    heroItalicPhrase: 'Bengaluru multi-court turfs.',
    heroSummary:
      'Built for football, box cricket, and pickleball arenas across HSR Layout, Koramangala, Whitefield, Sarjapur Road, Yelahanka, and Electronic City. Turn recurring tech-park groups into direct 0% commission bookings on your own website.',
    microMarkets: [
      'HSR Layout',
      'Koramangala',
      'Whitefield',
      'Sarjapur Road',
      'Yelahanka',
      'Electronic City',
    ],
    topSports: ['5v5 Football', '7v7 Football', 'Box Cricket', 'Pickleball'],
    typicalDayRateInr: '₹900 - ₹1,400/hr',
    typicalPrimeRateInr: '₹1,600 - ₹2,600/hr',
    peakWindowNote:
      'Outer Ring Road, Whitefield, and HSR Layout venues fill fast on Tuesday through Thursday evenings (7 PM to 11 PM) with startup and corporate leagues, followed by packed 6 AM to 10 AM weekend football mornings. Sudden evening showers make live schedule updates and clear cancellation terms critical for maintaining high Google ratings.',
    commissionSavingsExample: buildCommissionSavings('Bengaluru', 1600),
    launchSteps: [
      {
        title: 'Map every 5v5, 7v7, box cricket, and pickleball court',
        detail:
          'Add each court with separate weekday daytime, weeknight corporate prime, and weekend morning rate rules so players see live availability without calling your caretaker.',
      },
      {
        title: 'Link direct bank settlement via Razorpay OAuth',
        detail:
          'Connect your venue merchant account using Razorpay Technology Partner OAuth so booking payouts land straight in your bank (0% BookTurfly cut; custom partner rates discussed during onboarding) with Direct UPI ID and Pay-at-Venue fallback.',
      },
      {
        title: 'Share your direct booking link with corporate office captains',
        detail:
          'Drop your venue URL into Slack and WhatsApp office sports channels and pin it on Google Maps so regular weekly squads rebook directly at 0% commission.',
      },
    ],
    faqs: [
      {
        question: 'Can we keep marketplaces for new discovery while moving Bengaluru regulars to BookTurfly?',
        answer:
          'Yes. Many Bengaluru turf owners use aggregators only to fill quiet weekday afternoons while routing Google Maps visitors, Instagram followers, and recurring Whitefield or HSR corporate squads to their own BookTurfly site at 0% commission.',
      },
      {
        question: 'Does BookTurfly support multi-sport arenas with football, box cricket, and pickleball?',
        answer:
          'Yes. You can configure multiple courts and sports under one venue website, each with its own pricing schedule and shared Postgres conflict protection so front-desk walk-ins and online slots never clash.',
      },
      {
        question: 'How fast do online UPI payments settle for Bengaluru bookings?',
        answer:
          'BookTurfly never holds your slot revenue in an intermediary wallet. Payments settle directly through your own connected Razorpay merchant account on your T+1 or instant settlement schedule.',
      },
    ],
  },
  {
    slug: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    region: 'West',
    title: 'Turf Booking Software in Pune - Box Cricket & Football',
    metaDescription:
      'Zero-commission turf booking website for Pune arenas across Baner, Wakad & Kharadi. Live slot holds, direct UPI payouts, and flat 0%-commission pricing.',
    keywords: [
      'turf booking software in Pune',
      'box cricket booking website Pune',
      'zero commission turf management Pune',
      'turf calendar software Baner Wakad Hinjewadi Kharadi',
    ],
    heroHeadline: 'Direct turf booking software for Pune IT corridors and campuses.',
    heroItalicPhrase: 'Pune IT corridors and campuses.',
    heroSummary:
      'Manage box cricket, 5v5 football, and pickleball slots across Baner, Wakad, Kharadi, Hinjewadi, Viman Nagar, and Hadapsar from one live calendar. Replace manual registers and 10% to 15% aggregator fees with a flat 0%-commission website.',
    microMarkets: [
      'Baner',
      'Wakad',
      'Kharadi',
      'Hinjewadi',
      'Viman Nagar',
      'Hadapsar',
    ],
    topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
    typicalDayRateInr: '₹700 - ₹1,100/hr',
    typicalPrimeRateInr: '₹1,200 - ₹2,200/hr',
    peakWindowNote:
      'Hinjewadi, Baner-Balewadi, and Kharadi see dense weeknight demand from 7 PM to 11:30 PM from IT office teams, while student groups around Viman Nagar, Wakad, and Kothrud drive late-afternoon and weekend daytime bookings. Distinct afternoon student rates versus prime floodlight pricing let Pune owners fill slow midday slots without underpricing Friday nights.',
    commissionSavingsExample: buildCommissionSavings('Pune', 1300),
    launchSteps: [
      {
        title: 'Create daytime student and prime floodlight rate cards',
        detail:
          'Set affordable weekday afternoon rates for college squads alongside higher evening floodlight pricing for IT-belt corporate games, all calculated server-side at checkout.',
      },
      {
        title: 'Enable 5-minute UPI slot holds with direct bank settlement',
        detail:
          'Connect Razorpay OAuth so players lock slots cleanly while paying via GPay, PhonePe, or Paytm UPI, with Pay-at-Venue ready for walk-ins.',
      },
      {
        title: 'Give your ground caretaker a single live desk view',
        detail:
          'Staff log walk-in cash or UPI bookings on the exact same schedule used by your website, preventing double bookings during busy weekend evenings across Pune.',
      },
    ],
    faqs: [
      {
        question: 'How does BookTurfly help Pune arenas serve both college daytime teams and IT park evenings?',
        answer:
          'You can define separate hourly pricing rules for weekday daytime, weekday floodlight, and weekend windows in one schedule. Players see the exact price for each slot upfront without needing phone confirmation.',
      },
      {
        question: 'What prevents double bookings when students call the caretaker while another captain books online?',
        answer:
          'Online bookings and caretaker walk-in entries share one live Postgres schedule. When an online captain taps checkout, a 5-minute hold locks that slot immediately so nobody else can book or assign it.',
      },
      {
        question: 'How many monthly Pune slots does it take to beat a 10% commission app?',
        answer:
          'At a typical ₹1,300 blended slot price and 10% commission (₹130 per slot), just 12 direct bookings a month cover BookTurfly\'s flat 0%-commission fee. Every slot beyond that stays 100% with your venue.',
      },
    ],
  },
  {
    slug: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    region: 'South',
    title: 'Turf Booking Software in Hyderabad - Box Cricket & Turf',
    metaDescription:
      'Box cricket & turf booking software for Hyderabad owners in Gachibowli, Kondapur & Madhapur. Direct UPI payouts, 5-min holds, flat 0%-commission.',
    keywords: [
      'turf booking software in Hyderabad',
      'box cricket booking website Hyderabad',
      'zero commission turf management Hyderabad',
      'turf software Gachibowli Kondapur Madhapur Kompally',
    ],
    heroHeadline: 'Zero-commission booking software for Hyderabad box cricket turfs.',
    heroItalicPhrase: 'Hyderabad box cricket turfs.',
    heroSummary:
      'Built for busy box cricket and football venues in Gachibowli, Kondapur, Madhapur, Jubilee Hills, Kompally, and LB Nagar. Capture late-night floodlight bookings on your own website with direct UPI payouts and 0%-commission flat pricing.',
    microMarkets: [
      'Gachibowli',
      'Kondapur',
      'Madhapur',
      'Jubilee Hills',
      'Kompally',
      'LB Nagar',
    ],
    topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
    typicalDayRateInr: '₹800 - ₹1,200/hr',
    typicalPrimeRateInr: '₹1,400 - ₹2,400/hr',
    peakWindowNote:
      'West Hyderabad corridors around Gachibowli, Kondapur, and Madhapur experience sustained 7 PM to 1 AM box cricket and 5v5 rushes, intensifying during warm March to May nights when daytime heat pushes play under floodlights. Kompally and LB Nagar turfs draw strong repeat weekend family and neighborhood leagues.',
    commissionSavingsExample: buildCommissionSavings('Hyderabad', 1400),
    launchSteps: [
      {
        title: 'Publish your courts, floodlight hours, and summer rate tiers',
        detail:
          'List your box cricket cages and football pitches with separate morning, afternoon, and night floodlight tariffs so peak slots always price accurately.',
      },
      {
        title: 'Connect direct bank payouts via Razorpay OAuth',
        detail:
          'Accept instant GPay, PhonePe, and Paytm transfers straight into your business bank account with 0% BookTurfly booking commission and automatic Pay-at-Venue fallback.',
      },
      {
        title: 'Capture Google Maps "box cricket near me" traffic directly',
        detail:
          'Put your BookTurfly booking URL on your Google Business Profile, check-in standee QR, and WhatsApp broadcasts so Kondapur and Gachibowli captains book without aggregator fees.',
      },
    ],
    faqs: [
      {
        question: 'Can Hyderabad box cricket arenas take multi-hour tournament bookings online?',
        answer:
          'Yes. Captains can select consecutive slots directly from live court availability, lock them with a 5-minute UPI hold, and confirm multi-hour corporate or weekend matches without manual WhatsApp negotiation.',
      },
      {
        question: 'How do I stop staff leakage when handling walk-in cash and UPI at my turf counter?',
        answer:
          'Role-based caretaker access lets front-desk staff log walk-ins and verify player passes while keeping pricing edits, cash closing totals, and payment settings locked to the owner account.',
      },
      {
        question: 'Does BookTurfly charge any commission on repeat Gachibowli corporate teams?',
        answer:
          'No. Whether your arena runs 40 slots or 400 slots in a month, BookTurfly charges a flat 0%-commission and 0% booking commission.',
      },
    ],
  },
  {
    slug: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    region: 'South',
    title: 'Turf Booking Software in Chennai - 0% Commission Website',
    metaDescription:
      'Turf booking software for Chennai sports arenas on OMR, Velachery & Anna Nagar. Stop double bookings with 5-minute UPI holds with 0% commission flat.',
    keywords: [
      'turf booking software in Chennai',
      'box cricket booking website Chennai',
      'zero commission turf management Chennai',
      'turf booking website OMR Velachery Anna Nagar Porur',
    ],
    heroHeadline: 'Direct turf booking software for Chennai dawn and floodlight arenas.',
    heroItalicPhrase: 'Chennai dawn and floodlight arenas.',
    heroSummary:
      'Give your box cricket, 5v5, and 7v7 venue on OMR, Velachery, Anna Nagar, Porur, ECR, or Adyar its own branded booking website. Keep 100% of direct bookings with 5-minute UPI holds for 0%-commission flat.',
    microMarkets: ['OMR', 'Velachery', 'Anna Nagar', 'Porur', 'ECR', 'Adyar'],
    topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
    typicalDayRateInr: '₹800 - ₹1,200/hr',
    typicalPrimeRateInr: '₹1,300 - ₹2,200/hr',
    peakWindowNote:
      'Coastal heat and humidity drive strong 5:30 AM to 8:30 AM dawn fitness slots and 6:30 PM to 11 PM evening floodlight demand along OMR, Velachery, and Anna Nagar. During the October to December northeast monsoon, instant slot closures and published rain-reschedule policies prevent manual refund disputes.',
    commissionSavingsExample: buildCommissionSavings('Chennai', 1300),
    launchSteps: [
      {
        title: 'Configure early-morning 5:30 AM and floodlight slot schedules',
        detail:
          'Open early dawn hours and evening floodlight blocks with tailored pricing for OMR IT teams and neighborhood weekend cricket clubs.',
      },
      {
        title: 'Set up direct UPI payouts and northeast monsoon policies',
        detail:
          'Connect Razorpay OAuth straight to your bank and publish your clear rain-reschedule terms on your venue policies page.',
      },
      {
        title: 'Link Google Business Profile and WhatsApp repeat groups',
        detail:
          'Route players searching for turfs in Velachery, Anna Nagar, or OMR straight to your live booking calendar instead of a commission marketplace listing.',
      },
    ],
    faqs: [
      {
        question: 'Can we open slots as early as 5:00 AM or 5:30 AM for Chennai morning players?',
        answer:
          'Yes. You define exact daily opening and closing hours per weekday in your owner console, making it simple to serve early-morning football and box cricket regulars alongside night floodlight sessions.',
      },
      {
        question: 'How does BookTurfly help during Chennai northeast monsoon rain delays?',
        answer:
          'Your venue website displays your cancellation and rain-reschedule policy before players book. When sudden rain makes a pitch unplayable, you can block upcoming hours immediately from your phone so no new slots are sold.',
      },
      {
        question: 'Do players need to install an app to book my Chennai turf?',
        answer:
          'No. Players open your branded link directly in Chrome or Safari on iPhone or Android, pick a live slot, pay via GPay, PhonePe, or Paytm (or Pay at Venue), and get an instant booking pass.',
      },
    ],
  },
  {
    slug: 'delhi-ncr',
    name: 'Delhi NCR',
    state: 'Delhi, Haryana & Uttar Pradesh',
    region: 'North',
    title: 'Turf Booking Software in Delhi NCR - Gurugram & Noida',
    metaDescription:
      'Turf management & booking software for Delhi NCR arenas in Gurugram, Noida & Dwarka. Keep 100% of ₹2,000+ floodlight slots with 0% commission flat.',
    keywords: [
      'turf booking software in Delhi NCR',
      'turf booking website Gurugram Noida',
      'zero commission turf management Delhi',
      'box cricket and football turf software NCR',
    ],
    heroHeadline: 'Zero-commission booking software for Delhi NCR sports complexes.',
    heroItalicPhrase: 'Delhi NCR sports complexes.',
    heroSummary:
      'Run 7v7 football arenas, box cricket cages, and pickleball courts across Gurugram, Noida, Dwarka, Saket, Chhatarpur, and Indirapuram from one console. Keep 100% of high-ticket prime bookings for 0%-commission flat.',
    microMarkets: [
      'Gurugram',
      'Noida',
      'Dwarka',
      'Saket',
      'Chhatarpur',
      'Indirapuram',
    ],
    topSports: ['7v7 Football', '5v5 Football', 'Box Cricket', 'Pickleball'],
    typicalDayRateInr: '₹1,000 - ₹1,600/hr',
    typicalPrimeRateInr: '₹1,800 - ₹3,000/hr',
    peakWindowNote:
      'Delhi NCR sees sharp seasonal shifts: April to June heat concentrates bookings into 5 AM to 8 AM mornings and 7 PM to midnight floodlight windows, while December and January winter fog moves demand to sunny 10 AM to 4 PM daytime hours. Large multi-court venues in Gurugram, Chhatarpur, and Noida rely heavily on multi-hour league and corporate bookings.',
    commissionSavingsExample: buildCommissionSavings('Delhi NCR', 1800),
    launchSteps: [
      {
        title: 'Structure seasonal summer and winter pricing rules',
        detail:
          'Update daytime versus floodlight rate bands in minutes when NCR weather shifts from peak summer nights to winter afternoon play, keeping server-verified pricing accurate.',
      },
      {
        title: 'Connect direct UPI and card settlement to your own merchant account',
        detail:
          'Link Razorpay Technology Partner OAuth or your Direct UPI ID so ₹2,000+ prime football bookings settle straight into your bank without 10% to 15% aggregator deductions (custom Razorpay partner rates discussed during onboarding).',
      },
      {
        title: 'Sync multi-shift front-desk staff on one conflict-free calendar',
        detail:
          'Give complex managers in Gurugram, Noida, or Dwarka caretaker logins for walk-ins and check-ins while owner permissions protect rates and revenue reports.',
      },
    ],
    faqs: [
      {
        question: 'How much do Delhi NCR turf owners save by avoiding 10% to 15% commission on ₹2,000+ slots?',
        answer:
          'At 100 bookings per month averaging ₹1,800, a 10% to 15% commission costs ₹18,000 to ₹27,000 every month. BookTurfly charges a flat 0%-commission, keeping ₹16,501 to ₹25,501 per month inside your business.',
      },
      {
        question: 'Can we adjust peak pricing quickly between NCR summer nights and winter fog afternoons?',
        answer:
          'Yes. You can edit hourly rate bands and weekend rules anytime from your owner dashboard, and every new price updates live across your branded booking site right away.',
      },
      {
        question: 'Does BookTurfly work for multi-court complexes across Gurugram and Noida?',
        answer:
          'Yes. Each pitch or court has its own live calendar row with database-enforced conflict prevention, so large venues hosting concurrent 5v5, 7v7, box cricket, and pickleball matches stay organized.',
      },
    ],
  },
  {
    slug: 'ahmedabad',
    name: 'Ahmedabad',
    state: 'Gujarat',
    region: 'West',
    title: 'Box Cricket & Turf Booking Software in Ahmedabad - 0% Fee',
    metaDescription:
      'Box cricket & turf booking website for Ahmedabad arenas on SG Highway & Bopal. Handle late-night 9 PM-2 AM slots with direct UPI with 0% commission.',
    keywords: [
      'turf booking software in Ahmedabad',
      'box cricket booking website Ahmedabad',
      'zero commission turf management Ahmedabad',
      'box cricket booking software SG Highway Bopal Sindhu Bhavan',
    ],
    heroHeadline: 'Built for Ahmedabad late-night box cricket and turf venues.',
    heroItalicPhrase: 'Ahmedabad late-night box cricket',
    heroSummary:
      'Power box cricket, 5v5 football, and pickleball bookings across SG Highway, Bopal, Sindhu Bhavan Road, Prahlad Nagar, Chandkheda, and Nikol. Take 24/7 direct UPI bookings on your own website for a flat 0%-commission.',
    microMarkets: [
      'SG Highway',
      'Bopal',
      'Sindhu Bhavan Road',
      'Prahlad Nagar',
      'Chandkheda',
      'Nikol',
    ],
    topSports: ['Box Cricket', '5v5 Football', 'Pickleball'],
    typicalDayRateInr: '₹700 - ₹1,100/hr',
    typicalPrimeRateInr: '₹1,200 - ₹2,000/hr',
    peakWindowNote:
      'SG Highway, Sindhu Bhavan Road, and Bopal run one of India\'s strongest post-dinner box cricket schedules, with families, friend circles, and business groups booking consecutive 9 PM to 2 AM slots every weekend. Hot Gujarat afternoons require lower daytime pricing bands paired with premium night floodlight tariffs.',
    commissionSavingsExample: buildCommissionSavings('Ahmedabad', 1200),
    launchSteps: [
      {
        title: 'Publish daytime and late-night 9 PM to 2 AM box cricket tariffs',
        detail:
          'Separate hot afternoon budget hours from high-demand post-dinner floodlight slots so every player sees exact rates before booking.',
      },
      {
        title: 'Turn on 5-minute UPI holds with Razorpay',
        detail:
          'Stop double bookings when two friend groups send advance screenshots at the same time. Funds go directly to your merchant bank account at 0% BookTurfly commission.',
      },
      {
        title: 'Share one live booking link across WhatsApp and Instagram',
        detail:
          'Replace repetitive late-night "bhai 11 baje slot khali hai?" messages with a fast mobile link that shows open cages and confirms slots automatically.',
      },
    ],
    faqs: [
      {
        question: 'Can Ahmedabad box cricket owners run bookings past midnight until 2 AM?',
        answer:
          'Yes. You can configure late-night operating hours and prime night tariffs in your BookTurfly console so weekend 9 PM to 2 AM box cricket slots book themselves without anyone staying awake to answer calls.',
      },
      {
        question: 'How does BookTurfly stop payment screenshot confusion on WhatsApp?',
        answer:
          'When a player chooses a slot on your site, Postgres locks it for 10 minutes while they pay via your connected Razorpay checkout (GPay, PhonePe, Paytm, or cards). Confirmed slots update live automatically and issue a digital booking pass.',
      },
      {
        question: 'Can regular groups still reserve with Pay at Venue when needed?',
        answer:
          'Yes. Pay at Venue is built in as a real workflow alongside online UPI, and your caretaker marks cash or counter UPI collections inside the same daily register.',
      },
    ],
  },
  {
    slug: 'surat',
    name: 'Surat',
    state: 'Gujarat',
    region: 'West',
    title: 'Box Cricket Booking Software in Surat - 0% Commission Site',
    metaDescription:
      'Zero-commission box cricket booking software for Surat turfs in Vesu, Adajan & Piplod. Replace midnight WhatsApp replies with live UPI holds with 0% commission.',
    keywords: [
      'turf booking software in Surat',
      'box cricket booking website Surat',
      'zero commission turf management Surat',
      'box cricket software Vesu Adajan Piplod Dumas Road',
    ],
    heroHeadline: 'Zero-commission booking software for Surat box cricket arenas.',
    heroItalicPhrase: 'Surat box cricket arenas.',
    heroSummary:
      'Give your Vesu, Adajan, Piplod, Pal, Varachha, or Dumas Road turf a branded 24/7 booking site. Eliminate late-night availability calls, collect direct UPI into your bank, and pay a flat 0%-commission.',
    microMarkets: [
      'Vesu',
      'Adajan',
      'Piplod',
      'Pal',
      'Varachha',
      'Dumas Road',
    ],
    topSports: ['Box Cricket', '5v5 Football', 'Pickleball'],
    typicalDayRateInr: '₹600 - ₹1,000/hr',
    typicalPrimeRateInr: '₹1,000 - ₹1,800/hr',
    peakWindowNote:
      'Surat turfs across Vesu, Piplod, and Dumas Road thrive on high-repeat post-dinner box cricket from 8:30 PM past 1 AM, with business circles frequently booking 2 to 3 consecutive hours each week. Because most bookings come through WhatsApp word of mouth, a direct link removes midnight phone back-and-forth while keeping 100% of slot value.',
    commissionSavingsExample: buildCommissionSavings('Surat', 1100),
    launchSteps: [
      {
        title: 'List each box cricket cage with clear night floodlight rates',
        detail:
          'Add photos, court dimensions, parking notes, and distinct daytime versus night floodlight prices on your branded Surat turf website.',
      },
      {
        title: 'Connect your Razorpay account for direct bank payouts',
        detail:
          'Receive advance or full slot payments straight into your own bank (T+1 / Instant) with 0% BookTurfly booking commission (custom Razorpay partner rates discussed during onboarding) plus Direct UPI ID and Pay-at-Venue fallback.',
      },
      {
        title: 'Pin your booking link in Surat WhatsApp groups and Google Maps',
        detail:
          'Send regulars one clean link where they can book 2 or 3 back-to-back hours instantly instead of waiting for manual confirmation.',
      },
    ],
    faqs: [
      {
        question: 'Why do Surat box cricket owners prefer a direct website over WhatsApp-only bookings?',
        answer:
          'Regular Vesu and Adajan groups often check availability after dinner between 9 PM and midnight. A live BookTurfly link lets them see open cages, lock a 5-minute UPI hold, and confirm consecutive hours in seconds without waking up the owner or risking double bookings.',
      },
      {
        question: 'Can groups book 2 or 3 continuous hours for late-night box cricket matches?',
        answer:
          'Yes. Players can pick consecutive open hours in one checkout flow, see the server-calculated total immediately, and receive a shareable pass for their entire squad.',
      },
      {
        question: 'Are there any hidden per-booking deductions on online UPI bookings?',
        answer:
          'BookTurfly takes 0% commission per booking. Online UPI and card payments processed through your connected Razorpay merchant account carry custom partner rates discussed during onboarding and settle directly into your bank. Direct UPI ID and Pay-at-Venue bookings carry zero gateway fee.',
      },
    ],
  },
  {
    slug: 'kolkata',
    name: 'Kolkata',
    state: 'West Bengal',
    region: 'East',
    title: 'Turf Booking Software in Kolkata - Football & Box Cricket',
    metaDescription:
      'Football & box cricket turf booking software for Kolkata venues in Salt Lake & New Town. Direct UPI settlement, rain policies, flat 0%-commission.',
    keywords: [
      'turf booking software in Kolkata',
      'football turf booking website Kolkata',
      'box cricket booking software Salt Lake New Town',
      'zero commission turf management Kolkata',
    ],
    heroHeadline: 'Direct turf booking software for Kolkata football and box cricket.',
    heroItalicPhrase: 'Kolkata football and box cricket.',
    heroSummary:
      'Run 5v5 and 7v7 football turfs and box cricket arenas across Salt Lake, New Town, Rajarhat, Ballygunge, EM Bypass, and Behala on your own website. Collect direct UPI payments at 0% commission for 0%-commission flat.',
    microMarkets: [
      'Salt Lake',
      'New Town',
      'Rajarhat',
      'Ballygunge',
      'EM Bypass',
      'Behala',
    ],
    topSports: ['5v5 Football', '7v7 Football', 'Box Cricket', 'Pickleball'],
    typicalDayRateInr: '₹700 - ₹1,100/hr',
    typicalPrimeRateInr: '₹1,200 - ₹2,000/hr',
    peakWindowNote:
      'Kolkata\'s strong football culture drives packed weekday evenings (6 PM to 10:30 PM) and Sunday morning 5v5 and 7v7 leagues across Salt Lake, New Town, and EM Bypass, alongside growing Sector V corporate box cricket. Heavy June to September monsoon showers make published rain-reschedule terms and live turf status essential.',
    commissionSavingsExample: buildCommissionSavings('Kolkata', 1200),
    launchSteps: [
      {
        title: 'Publish your football pitches, turf specs, and hourly rates',
        detail:
          'Highlight turf quality, drainage, floodlights, and weekday versus Sunday-morning pricing so Salt Lake and New Town clubs book with confidence.',
      },
      {
        title: 'Enable direct UPI payments and monsoon rain-policy clarity',
        detail:
          'Connect Razorpay OAuth straight to your bank and display your rain-reschedule policy clearly on your venue site.',
      },
      {
        title: 'Move weekly neighborhood football clubs onto your own link',
        detail:
          'Share your direct venue URL on Google Maps, Instagram, and regular club WhatsApp groups so weekly rebookings stay at 0% commission.',
      },
    ],
    faqs: [
      {
        question: 'How does BookTurfly help Kolkata football venues keep weekly clubs at 0% commission?',
        answer:
          'Once a local 5v5 or 7v7 club plays at your arena, give the captain your direct BookTurfly URL (yourname.bookturfly.in or your custom domain). Every weekly rebooking goes straight to your bank with zero marketplace fee.',
      },
      {
        question: 'Can we display drainage and rain-reschedule terms for Kolkata monsoon months?',
        answer:
          'Yes. Every venue site includes a built-in policies page for cancellation windows, refunds, and rain rules, plus instant owner slot blocking if heavy monsoon rain forces a pause.',
      },
      {
        question: 'Can Sector V corporate teams book and pay online via UPI or cards?',
        answer:
          'Yes. Connect your Razorpay merchant account via Technology Partner OAuth to accept UPI (GPay, PhonePe, Paytm), cards, and netbanking directly at 0% BookTurfly commission (custom partner rates discussed during onboarding), or start with a Manual UPI ID at ₹0 fee.',
      },
    ],
  },
  {
    slug: 'jaipur',
    name: 'Jaipur',
    state: 'Rajasthan',
    region: 'North',
    title: 'Turf Booking Software in Jaipur - Box Cricket & Football',
    metaDescription:
      'Turf booking software for Jaipur box cricket & football arenas in Vaishali Nagar & Mansarovar. Direct UPI, seasonal pricing, flat 0%-commission.',
    keywords: [
      'turf booking software in Jaipur',
      'box cricket booking website Jaipur',
      'zero commission turf management Jaipur',
      'turf booking system Vaishali Nagar Mansarovar Jagatpura',
    ],
    heroHeadline: 'Zero-commission booking software for Jaipur box cricket and turfs.',
    heroItalicPhrase: 'Jaipur box cricket and turfs.',
    heroSummary:
      'Manage box cricket, 5v5 football, and pickleball venues across Vaishali Nagar, Mansarovar, Malviya Nagar, Jagatpura, Tonk Road, and C-Scheme from one live schedule. Keep 100% of bookings with 0% commission flat.',
    microMarkets: [
      'Vaishali Nagar',
      'Mansarovar',
      'Malviya Nagar',
      'Jagatpura',
      'Tonk Road',
      'C-Scheme',
    ],
    topSports: ['Box Cricket', '5v5 Football', 'Pickleball'],
    typicalDayRateInr: '₹600 - ₹1,000/hr',
    typicalPrimeRateInr: '₹1,000 - ₹1,700/hr',
    peakWindowNote:
      'Intense April to June heat concentrates Jaipur bookings into 5:30 AM to 8 AM mornings and 7:30 PM to midnight floodlight windows, while cool October to February winters drive busy afternoon sessions across Vaishali Nagar, Mansarovar, and Jagatpura. College squads around Malviya Nagar and Tonk Road respond quickly to Instagram bio booking links.',
    commissionSavingsExample: buildCommissionSavings('Jaipur', 1100),
    launchSteps: [
      {
        title: 'Set seasonal pricing for summer nights and winter afternoons',
        detail:
          'Configure morning, daytime, and evening floodlight rates in minutes so your pricing matches Jaipur\'s seasonal demand swings without manual edits on every call.',
      },
      {
        title: 'Reduce verbal no-shows with 5-minute advance UPI holds',
        detail:
          'Require instant UPI confirmation via your connected Razorpay merchant account during peak hours while keeping Pay-at-Venue available when you choose.',
      },
      {
        title: 'Convert Instagram Reels and Google Maps searches directly',
        detail:
          'Place your BookTurfly booking link in your Instagram bio and Google Business Profile so college groups and neighborhood teams confirm slots 24/7.',
      },
    ],
    faqs: [
      {
        question: 'How does BookTurfly help cut last-minute no-shows on Jaipur prime evening slots?',
        answer:
          'Instead of holding prime 8 PM to 11 PM slots on a verbal phone promise, share your live booking link with 5-minute UPI checkout holds. Players pay directly to your merchant account to lock their slot.',
      },
      {
        question: 'Is a 0%-commission flat fee worth it for Jaipur turf rates around ₹1,000 to ₹1,200?',
        answer:
          'Yes. At ₹1,100 average per slot and a 10% commission rate, just 14 monthly slots cover the entire 0%-commission flat subscription. At 100 slots a month, you save ₹9,501 to ₹15,001 every month versus 10% to 15% marketplaces.',
      },
      {
        question: 'Can we share our turf availability quickly on WhatsApp and Instagram?',
        answer:
          'Yes. Your branded website URL works cleanly from Instagram bios, WhatsApp chats, and Google Maps, and you can pair it with BookTurfly\'s free WhatsApp slot broadcast generator anytime.',
      },
    ],
  },
  {
    slug: 'kochi',
    name: 'Kochi',
    state: 'Kerala',
    region: 'South',
    title: 'Turf Booking Software in Kochi - Sevens Football & Turf',
    metaDescription:
      'Sevens football & turf booking software for Kochi venues in Kakkanad, Edappally & Vyttila. Keep regular clubs at 0% commission for flat 0%-commission plan.',
    keywords: [
      'turf booking software in Kochi',
      'football turf booking website Kochi',
      'zero commission turf management Kerala',
      'turf calendar software Kakkanad Edappally Vyttila Aluva',
    ],
    heroHeadline: 'Direct turf booking software for Kochi sevens football arenas.',
    heroItalicPhrase: 'Kochi sevens football arenas.',
    heroSummary:
      'Built for high-repeat 7v7 football, 5v5 football, and box cricket turfs across Kakkanad, Edappally, Vyttila, Kalamassery, Aluva, and Fort Kochi. Stop paying per-slot commissions on loyal weekly clubs with flat 0%-commission software.',
    microMarkets: [
      'Kakkanad',
      'Edappally',
      'Vyttila',
      'Kalamassery',
      'Aluva',
      'Fort Kochi',
    ],
    topSports: ['7v7 Football', '5v5 Football', 'Box Cricket', 'Badminton'],
    typicalDayRateInr: '₹700 - ₹1,100/hr',
    typicalPrimeRateInr: '₹1,200 - ₹2,000/hr',
    peakWindowNote:
      'Kerala\'s deep sevens football culture gives Kochi one of India\'s highest repeat-booking rates: Infopark tech teams in Kakkanad and local clubs in Edappally, Vyttila, and Aluva book 6 AM to 8 AM and 6 PM to 11 PM slots all year. During June to August southwest monsoon storms, instant availability updates and clear rain rules save hours of phone calls.',
    commissionSavingsExample: buildCommissionSavings('Kochi', 1200),
    launchSteps: [
      {
        title: 'Configure 7v7, 5v5, and box cricket pitches on one live site',
        detail:
          'Publish your turf photos, drainage notes, opening hours, and daytime versus evening floodlight rates on your own branded Kochi booking link.',
      },
      {
        title: 'Enable direct UPI settlement with Pay-at-Venue fallback',
        detail:
          'Connect Razorpay OAuth so booking amounts land straight into your bank at 0% BookTurfly commission (custom partner rates discussed during onboarding), or accept ₹0-fee Direct UPI ID payments.',
      },
      {
        title: 'Move Infopark and neighborhood clubs onto direct weekly booking',
        detail:
          'Share your link across Kakkanad office groups and local football WhatsApp chats so recurring matches never pay 10% to 15% aggregator fees.',
      },
    ],
    faqs: [
      {
        question: 'Why do Kochi sevens football venues benefit most from 0% commission software?',
        answer:
          'Because Kochi turfs rely heavily on loyal local clubs and Kakkanad Infopark groups playing every single week, paying 10% to 15% commission on repeat teams quickly drains margins. BookTurfly\'s flat 0%-commission fee lets you keep 100% of every repeat booking.',
      },
      {
        question: 'Can caretakers manage walk-in regulars alongside online bookings on the same screen?',
        answer:
          'Yes. Your caretaker desk and public booking website read and write the exact same live Postgres schedule, preventing double bookings during peak 6 PM to 10 PM football rushes.',
      },
      {
        question: 'How does BookTurfly handle heavy southwest monsoon weather in Kerala?',
        answer:
          'You can note covered-roof or drainage details on your venue page, publish clear rain-reschedule terms before checkout, and block weather-impacted hours immediately from your phone if needed.',
      },
    ],
  },
  {
    slug: 'indore',
    name: 'Indore',
    state: 'Madhya Pradesh',
    region: 'Central',
    title: 'Turf Booking Software in Indore - Box Cricket & Football',
    metaDescription:
      'Zero-commission turf booking software for Indore box cricket & football arenas on Vijay Nagar & Bypass Road. Live UPI holds for 0%-commission flat.',
    keywords: [
      'turf booking software in Indore',
      'box cricket booking website Indore',
      'zero commission turf management Indore',
      'turf software Vijay Nagar Super Corridor Bypass Road',
    ],
    heroHeadline: 'Zero-commission booking software for Indore box cricket and turfs.',
    heroItalicPhrase: 'Indore box cricket and turfs.',
    heroSummary:
      'Give your Vijay Nagar, Super Corridor, Bypass Road, AB Road, Bhawarkua, or Rau turf a branded website with live slot availability, 5-minute UPI holds, and walk-in desk sync for a flat 0%-commission.',
    microMarkets: [
      'Vijay Nagar',
      'Super Corridor',
      'Bypass Road',
      'AB Road',
      'Bhawarkua',
      'Rau',
    ],
    topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
    typicalDayRateInr: '₹600 - ₹900/hr',
    typicalPrimeRateInr: '₹1,000 - ₹1,600/hr',
    peakWindowNote:
      'Indore\'s growing turf belt across Vijay Nagar, Bypass Road, and Super Corridor pairs strong afternoon college demand from Bhawarkua and Rau with energetic 8 PM to midnight box cricket play. With competitive Central India hourly rates, avoiding 10% to 15% per-booking marketplace fees protects operating margins immediately.',
    commissionSavingsExample: buildCommissionSavings('Indore', 1000),
    launchSteps: [
      {
        title: 'Publish your courts with college daytime and night prime rates',
        detail:
          'Set distinct afternoon pricing for Bhawarkua and Rau student squads alongside evening floodlight rates for Vijay Nagar and Bypass Road prime play.',
      },
      {
        title: 'Link Razorpay UPI with 5-minute holds',
        detail:
          'Collect advance slot bookings directly in your bank account at 0% BookTurfly commission so verbal bookings stop turning into empty evening courts.',
      },
      {
        title: 'Connect Google Maps, Instagram, and caretaker walk-in tracking',
        detail:
          'Route Google Maps clicks straight to your live calendar while staff log walk-in cash or UPI payments in one unified operations console.',
      },
    ],
    faqs: [
      {
        question: 'How fast does BookTurfly pay for itself at Indore average turf rates?',
        answer:
          'At an average ₹1,000 slot price and 10% marketplace commission (₹100 per booking), just 15 direct bookings a month cover BookTurfly\'s flat 0%-commission fee. At 100 bookings per month, you save ₹8,501 to ₹13,501 monthly.',
      },
      {
        question: 'Can we launch our Indore turf website even before connecting an online payment gateway?',
        answer:
          'Yes. You can publish your branded website and live slot calendar immediately using Pay at Venue, then connect Razorpay OAuth whenever your merchant KYC is ready.',
      },
      {
        question: 'Does BookTurfly help track whether bookings came from Google Maps, Instagram, or WhatsApp?',
        answer:
          'Yes. Built-in traffic source attribution shows inside your owner bookings screen which channels bring paid slots, helping you focus local promotion around Vijay Nagar, Super Corridor, and Bypass Road.',
      },
    ],
  },
  ...([
    {
      slug: 'navi-mumbai',
      name: 'Navi Mumbai',
      state: 'Maharashtra',
      region: 'West',
      microMarkets: ['Vashi', 'Nerul', 'Kharghar', 'Seawoods', 'Airoli', 'Belapur'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
      dayRate: '₹800 - ₹1,200/hr',
      primeRate: '₹1,400 - ₹2,200/hr',
      avgSlot: 1300,
      peakNote:
        'Navi Mumbai arenas across Kharghar, Vashi, Nerul, and Airoli run packed 7 PM to 1 AM box cricket and corporate 5v5 football schedules. Direct Google Maps bookings with 5-minute UPI holds protect every prime evening slot from 10% to 15% aggregator cuts.',
    },
    {
      slug: 'thane',
      name: 'Thane',
      state: 'Maharashtra',
      region: 'West',
      microMarkets: ['Ghodbunder Road', 'Hiranandani Estate', 'Majiwada', 'Kolshet', 'Vartak Nagar', 'Wagle Estate'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Badminton'],
      dayRate: '₹800 - ₹1,100/hr',
      primeRate: '₹1,300 - ₹2,100/hr',
      avgSlot: 1250,
      peakNote:
        'Ghodbunder Road, Hiranandani Estate, and Kolshet rooftops host dense housing-society box cricket leagues and late-night matches until 2 AM. Turning repeat residential squads into direct BookTurfly bookings saves lakhs every year.',
    },
    {
      slug: 'nashik',
      name: 'Nashik',
      state: 'Maharashtra',
      region: 'West',
      microMarkets: ['College Road', 'Gangapur Road', 'Indira Nagar', 'Pathardi Phata', 'Panchavati', 'Satpur'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
      dayRate: '₹600 - ₹900/hr',
      primeRate: '₹1,000 - ₹1,600/hr',
      avgSlot: 1000,
      peakNote:
        'Nashik venues along College Road, Gangapur Road, and Indira Nagar blend student daytime bookings with post-dinner box cricket. BookTurfly Founding Tier-2/3 pricing and 5-minute UPI advance holds stop verbal cancellations cleanly.',
    },
    {
      slug: 'vadodara',
      name: 'Vadodara',
      state: 'Gujarat',
      region: 'West',
      microMarkets: ['Alkapuri', 'Gotri', 'Vasna Bhayli', 'Manjalpur', 'Waghodia Road', 'Karelibaug'],
      topSports: ['Box Cricket', 'Pickleball', '5v5 Football', '7v7 Football'],
      dayRate: '₹600 - ₹900/hr',
      primeRate: '₹1,000 - ₹1,700/hr',
      avgSlot: 1050,
      peakNote:
        'Gotri, Vasna Bhayli, and Alkapuri box cricket and pickleball arenas see relentless 9 PM to 2 AM night play. Cross-midnight slot scheduling and 2 AM business-day closing keep caretaker accounts balanced automatically.',
    },
    {
      slug: 'nagpur',
      name: 'Nagpur',
      state: 'Maharashtra',
      region: 'Central',
      microMarkets: ['Dharampeth', 'Wardha Road', 'Manish Nagar', 'Trimurti Nagar', 'Civil Lines', 'Hingna Road'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Badminton'],
      dayRate: '₹600 - ₹850/hr',
      primeRate: '₹1,000 - ₹1,500/hr',
      avgSlot: 950,
      peakNote:
        'Nagpur turfs on Wardha Road, Manish Nagar, and Dharampeth thrive on cooler night floodlight hours from 7 PM to 1 AM. Direct UPI advance booking keeps margins 100% with the venue owner.',
    },
    {
      slug: 'coimbatore',
      name: 'Coimbatore',
      state: 'Tamil Nadu',
      region: 'South',
      microMarkets: ['RS Puram', 'Peelamedu', 'Saravanampatti', 'Race Course', 'Avinashi Road', 'Saibaba Colony'],
      topSports: ['5v5 Football', 'Box Cricket', '7v7 Football', 'Badminton'],
      dayRate: '₹700 - ₹1,000/hr',
      primeRate: '₹1,100 - ₹1,800/hr',
      avgSlot: 1100,
      peakNote:
        'Saravanampatti IT corridors and Peelamedu college hubs drive high-frequency weekday and weekend turf demand in Coimbatore. One live Postgres calendar syncs online UPI slots with caretaker walk-in entries.',
    },
    {
      slug: 'chandigarh',
      name: 'Chandigarh',
      state: 'Chandigarh Tricity',
      region: 'North',
      microMarkets: ['Mohali', 'Zirakpur', 'Panchkula', 'Sector 17', 'IT Park', 'Kharar'],
      topSports: ['5v5 Football', 'Box Cricket', 'Pickleball', 'Padel'],
      dayRate: '₹800 - ₹1,100/hr',
      primeRate: '₹1,300 - ₹2,200/hr',
      avgSlot: 1250,
      peakNote:
        'Tricity arenas across Mohali, Zirakpur, and Panchkula run multi-sport football, box cricket, and pickleball courts with strong evening demand. Combined-pitch locking and dynamic day/time pricing maximize court yield.',
    },
    {
      slug: 'lucknow',
      name: 'Lucknow',
      state: 'Uttar Pradesh',
      region: 'North',
      microMarkets: ['Gomti Nagar', 'Gomti Nagar Extension', 'Alambagh', 'Indira Nagar', 'Shaheed Path', 'Hazratganj'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
      dayRate: '₹650 - ₹950/hr',
      primeRate: '₹1,100 - ₹1,800/hr',
      avgSlot: 1050,
      peakNote:
        'Gomti Nagar, Shaheed Path, and Indira Nagar turfs experience sharp weekend and post-dinner peaks. Replacing WhatsApp back-and-forth with a 3-tap mobile booking website fills slots faster at 0% commission.',
    },
    {
      slug: 'bhopal',
      name: 'Bhopal',
      state: 'Madhya Pradesh',
      region: 'Central',
      microMarkets: ['Kolar Road', 'Arera Colony', 'Hoshangabad Road', 'MP Nagar', 'Bawadiya Kalan', 'Shahpura'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Badminton'],
      dayRate: '₹550 - ₹850/hr',
      primeRate: '₹950 - ₹1,500/hr',
      avgSlot: 950,
      peakNote:
        'Kolar Road, Hoshangabad Road, and Arera Colony turfs depend on steady student and residential box cricket regulars. Flat 0%-commission pricing keeps local unit economics healthy year-round.',
    },
    {
      slug: 'visakhapatnam',
      name: 'Visakhapatnam',
      state: 'Andhra Pradesh',
      region: 'South',
      microMarkets: ['MVP Colony', 'Madhurawada', 'Rushikonda', 'Seethammadhara', 'Gajuwaka', 'Beach Road'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Pickleball'],
      dayRate: '₹650 - ₹950/hr',
      primeRate: '₹1,100 - ₹1,700/hr',
      avgSlot: 1050,
      peakNote:
        'Madhurawada IT hills, MVP Colony, and Rushikonda coastal arenas attract heavy evening box cricket and 5v5 traffic. 1-tap monsoon rain credits protect venue cash flow during coastal squalls.',
    },
    {
      slug: 'kalyan-dombivli',
      name: 'Kalyan-Dombivli',
      state: 'Maharashtra',
      region: 'West',
      microMarkets: ['Khadakpada', 'Palava City', 'Kalyan West', 'Dombivli East', 'Shilphata', 'Bhiwandi Road'],
      topSports: ['Box Cricket', '5v5 Football', '7v7 Football', 'Badminton'],
      dayRate: '₹600 - ₹900/hr',
      primeRate: '₹1,000 - ₹1,650/hr',
      avgSlot: 1000,
      peakNote:
        'Khadakpada, Palava City, Dombivli East, and Bhiwandi Road turfs see massive nightly box cricket volume from commuters and local youth leagues. Caretaker cash handover tracking and direct UPI prevent gate leakage.',
    },
    {
      slug: 'mysuru',
      name: 'Mysuru',
      state: 'Karnataka',
      region: 'South',
      microMarkets: ['Vijayanagar', 'Gokulam', 'Hebbal', 'Bogadi', 'Saraswathipuram', 'Ring Road'],
      topSports: ['5v5 Football', 'Box Cricket', '7v7 Football', 'Badminton'],
      dayRate: '₹600 - ₹900/hr',
      primeRate: '₹1,000 - ₹1,600/hr',
      avgSlot: 1000,
      peakNote:
        'Vijayanagar, Gokulam, and Hebbal arenas serve steady IT campus and college teams every evening. Direct Google Maps booking links with 5-minute UPI holds deliver instant confirmations at zero booking commission.',
    },
  ] as const).map(
    (item): CityHub => ({
      slug: item.slug,
      name: item.name,
      state: item.state,
      region: item.region,
      title: `Turf Booking Software in ${item.name}`,
      metaDescription: `0% commission turf booking software for ${item.name} arenas (${item.microMarkets[0]} & ${item.microMarkets[1]}). 5-min UPI holds with 0% commission.`,
      keywords: [
        `turf booking software in ${item.name}`,
        `box cricket booking website ${item.name}`,
        `zero commission turf management ${item.name}`,
        `turf software ${item.microMarkets.slice(0, 3).join(' ')}`,
      ],
      heroHeadline: `0% commission turf software in ${item.name}.`,
      heroItalicPhrase: `${item.name}.`,
      heroSummary: `Give your ${item.microMarkets.slice(0, 4).join(', ')} turf its own branded mobile booking website with live Postgres slots, 5-minute UPI holds, and walk-in caretaker sync for a flat 0%-commission.`,
      microMarkets: [...item.microMarkets],
      topSports: [...item.topSports],
      typicalDayRateInr: item.dayRate,
      typicalPrimeRateInr: item.primeRate,
      peakWindowNote: item.peakNote,
      commissionSavingsExample: buildCommissionSavings(item.name, item.avgSlot),
      launchSteps: [
        {
          title: `Publish your ${item.name} courts & day/night price grid`,
          detail: `Set daytime, evening floodlight, and late-night 11 PM to 2 AM rates in minutes and publish same-day (2-3 hours) with Pay at Venue.`,
        },
        {
          title: 'Connect direct Razorpay UPI with 5-minute slot holds',
          detail:
            'Accept 35% online advances via GPay, PhonePe, or Paytm straight to your bank account (0% BookTurfly commission; custom Razorpay partner rates discussed during onboarding).',
        },
        {
          title: 'Unify Google Maps clicks & caretaker gate walk-ins',
          detail: `Point your ${item.name} Google Business Profile directly to your live booking site while staff log walk-in cash and shift handovers in one calendar.`,
        },
      ],
      faqs: [
        {
          question: `How much does BookTurfly cost for a turf in ${item.name}?`,
          answer: BRAND_CONFIG.showPublicPricing ? `Single Venue (1 venue, 1-3 courts) is ${formatInr(SITE_CONFIG.pricePerMonth)}/mo (or ${formatInr(SITE_CONFIG.annualPrice)}/year with 2 months free) with 0% booking commission. Multi-venue arenas (4-9 courts) are ₹2,499/month.` : 'BookTurfly charges 0% booking commission across Single Venue (1-3 courts), Multi-Venue / Growth (4-9 courts), and Arena Chain (10+ courts) plans, with custom flat pricing discussed during onboarding.',
        },
        {
          question: `How does BookTurfly prevent double bookings in ${item.name}?`,
          answer:
            'Every online UPI hold (5-minute atomic lock), phone reservation, walk-in entry, and combined 5v5/7v7 pitch rule runs inside one live Postgres schedule with database-level exclusion constraints.',
        },
        {
          question: 'Can we launch today even before online gateway KYC completes?',
          answer:
            'Yes. You can publish your branded booking website same-day using Pay at Venue and connect Razorpay OAuth in parallel once your merchant KYC approves.',
        },
      ],
    })
  ),
] as const;

const NEARBY_CITY_MAP: Record<CityHubSlug, readonly CityHubSlug[]> = {
  mumbai: ['navi-mumbai', 'thane', 'kalyan-dombivli', 'pune'],
  'navi-mumbai': ['mumbai', 'thane', 'kalyan-dombivli', 'pune'],
  thane: ['mumbai', 'navi-mumbai', 'kalyan-dombivli', 'nashik'],
  'kalyan-dombivli': ['thane', 'navi-mumbai', 'mumbai', 'nashik'],
  nashik: ['thane', 'pune', 'mumbai', 'surat'],
  bengaluru: ['mysuru', 'chennai', 'hyderabad', 'coimbatore'],
  mysuru: ['bengaluru', 'coimbatore', 'kochi', 'chennai'],
  pune: ['mumbai', 'navi-mumbai', 'nashik', 'hyderabad'],
  hyderabad: ['visakhapatnam', 'bengaluru', 'nagpur', 'pune'],
  visakhapatnam: ['hyderabad', 'chennai', 'kolkata', 'bengaluru'],
  chennai: ['coimbatore', 'bengaluru', 'kochi', 'visakhapatnam'],
  coimbatore: ['kochi', 'chennai', 'mysuru', 'bengaluru'],
  'delhi-ncr': ['chandigarh', 'jaipur', 'lucknow', 'indore'],
  chandigarh: ['delhi-ncr', 'jaipur', 'lucknow', 'ahmedabad'],
  lucknow: ['delhi-ncr', 'chandigarh', 'bhopal', 'kolkata'],
  ahmedabad: ['vadodara', 'surat', 'jaipur', 'mumbai'],
  vadodara: ['ahmedabad', 'surat', 'indore', 'mumbai'],
  surat: ['vadodara', 'ahmedabad', 'mumbai', 'nashik'],
  kolkata: ['visakhapatnam', 'lucknow', 'hyderabad', 'delhi-ncr'],
  jaipur: ['delhi-ncr', 'ahmedabad', 'indore', 'chandigarh'],
  kochi: ['coimbatore', 'mysuru', 'bengaluru', 'chennai'],
  indore: ['bhopal', 'vadodara', 'jaipur', 'nagpur'],
  bhopal: ['indore', 'nagpur', 'lucknow', 'jaipur'],
  nagpur: ['bhopal', 'indore', 'hyderabad', 'pune'],
};

const CITY_HUB_BY_SLUG = new Map<string, CityHub>(
  CITY_HUBS.map((hub) => [hub.slug, hub])
);

export function getCityHub(slug: string): CityHub | undefined {
  return CITY_HUB_BY_SLUG.get(slug.trim().toLowerCase());
}

export function getNearbyCityHubs(slug: string, limit = 4): CityHub[] {
  const normalized = slug.trim().toLowerCase();
  const current = CITY_HUB_BY_SLUG.get(normalized);
  if (!current) {
    return CITY_HUBS.slice(0, Math.max(0, limit));
  }

  const orderedSlugs: CityHubSlug[] = [
    ...(NEARBY_CITY_MAP[current.slug] ?? []),
    ...CITY_HUBS.filter((hub) => hub.slug !== current.slug && hub.region === current.region).map(
      (hub) => hub.slug
    ),
    ...CITY_HUBS.filter((hub) => hub.slug !== current.slug).map((hub) => hub.slug),
  ];

  const seen = new Set<string>([current.slug]);
  const result: CityHub[] = [];

  for (const candidateSlug of orderedSlugs) {
    if (result.length >= limit) break;
    if (seen.has(candidateSlug)) continue;
    const hub = CITY_HUB_BY_SLUG.get(candidateSlug);
    if (!hub) continue;
    seen.add(candidateSlug);
    result.push(hub);
  }

  return result;
}
