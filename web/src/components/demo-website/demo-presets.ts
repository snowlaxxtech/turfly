import type {
  Court,
  OperatingHours,
  PriceRule,
  PublicVenue,
  ReviewRow,
  VenuePromotionalBanner,
  VenueSitePageId,
} from '@/lib/domain';
import type { VenueWithProgram } from '@/lib/supabase/queries';
import {
  SITE_CONFIG_VERSION,
  SITE_SECTION_IDS,
  type SiteColorMode,
  type SiteConfig,
  type SiteFontPairId,
  type SiteHeroStyle,
  type SitePaletteId,
  type SiteRadiusStyle,
  type SiteSectionToggles,
  type SiteTemplateId,
} from '@/lib/venue-site';

export interface DemoVenuePreset {
  id: 'greenlane' | 'marinedrive' | 'smashpoint' | 'royalpitch';
  badge: string;
  name: string;
  slug: string;
  customDomain: string;
  tagline: string;
  headline: string;
  subheadline: string;
  about: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  address: string;
  landmark: string;
  parkingInstructions: string;
  lat: number;
  lng: number;
  publicPhone: string;
  publicEmail: string;
  startingPriceRupees: number;
  paymentPolicy: 'advance_online' | 'full_online' | 'pay_at_venue';
  advancePercent: number;
  cancellationHours: number;
  refundPercentage: number;
  rescheduleHours: number;
  rainPolicy: string;
  logoUrl: string;
  heroImageUrl: string;
  galleryImages: string[];
  templateId: SiteTemplateId;
  palette: SitePaletteId;
  mode: SiteColorMode;
  accent: string;
  fontPair: SiteFontPairId;
  radiusStyle: SiteRadiusStyle;
  heroStyle: SiteHeroStyle;
  sports: string[];
  highlights: string[];
  facilities: string[];
  banner: VenuePromotionalBanner;
  courts: {
    id: string;
    name: string;
    description: string;
    supportedSports: string[];
    defaultDurationMinutes: number;
    weekdayRupees: number;
    weekendRupees: number;
    peakRupees: number;
  }[];
  offers: {
    title: string;
    description: string;
    badge: string;
    validUntil: string;
  }[];
  events: {
    title: string;
    description: string;
    schedule: string;
  }[];
  coaching: {
    title: string;
    description: string;
    programs: string[];
  };
  rules: string[];
  faq: { question: string; answer: string }[];
  reviews: {
    id: string;
    customerName: string;
    rating: number;
    comment: string;
    sportSlug: string;
    createdAt: string;
    ownerReply: string | null;
  }[];
}

export const DEMO_LOGO_OPTIONS = [
  { id: 'greenlane', label: 'Pitch Shield Crest', url: '/demo/crest-greenlane.svg' },
  { id: 'marinedrive', label: 'Floodlight Circle Crest', url: '/demo/crest-marinedrive.svg' },
  { id: 'turfly-mark', label: 'Minimal Monogram', url: '/brand/turfly-mark.svg' },
] as const;

export const DEMO_VENUE_PRESETS: DemoVenuePreset[] = [
  {
    id: 'greenlane',
    badge: 'Football & Box Cricket',
    name: 'Greenlane Floodlit Arena',
    slug: 'greenlane',
    customDomain: 'book.greenlanearena.in',
    tagline: 'FIFA-grade 5v5 and 7v7 football turf with enclosed box cricket in Indiranagar.',
    headline: 'Floodlit turf built for fast five-a-side and late-night box cricket.',
    subheadline:
      'Check live court slots, lock your time in 30 seconds, pay a 30% UPI advance or pay at the turf, and share the match pass on WhatsApp.',
    about:
      'Greenlane Floodlit Arena is an independent three-court venue off 100 Feet Road, Indiranagar. We run 50mm monofilament shock-pad turf for 5v5 and 7v7 football alongside a high-netted box cricket arena. Every slot is conflict-checked in real time so your team never arrives to a double-booked pitch.',
    locality: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    address: '42, 100 Feet Road, HAL 2nd Stage, Indiranagar',
    landmark: 'Opposite Indiranagar Metro Gate 2, behind Domlur Flyover',
    parkingInstructions: 'Dedicated basement parking for 25 two-wheelers and 12 cars inside Gate B.',
    lat: 12.9784,
    lng: 77.6408,
    publicPhone: '+91 98450 11223',
    publicEmail: 'bookings@greenlanearena.in',
    startingPriceRupees: 1000,
    paymentPolicy: 'advance_online',
    advancePercent: 30,
    cancellationHours: 12,
    refundPercentage: 100,
    rescheduleHours: 6,
    rainPolicy: '100% slot reschedule or credit note if heavy rain makes an uncovered pitch unplayable.',
    logoUrl: '/demo/crest-greenlane.svg',
    heroImageUrl: '/blog/local-seo-maps-turf.jpg',
    galleryImages: [
      '/blog/local-seo-maps-turf.jpg',
      '/blog/revenue-pricing-turf.jpg',
      'https://images.unsplash.com/photo-1487466365202-1afdb86c764e?auto=format&fit=crop&w=1400&q=82',
      '/blog/social-whatsapp-turf.jpg',
    ],
    templateId: 'stadium-night',
    palette: 'floodlight',
    mode: 'dark',
    accent: '#c9f16c',
    fontPair: 'stadium-display',
    radiusStyle: 'soft',
    heroStyle: 'split',
    sports: ['football-5', 'football-7', 'box-cricket'],
    highlights: [
      'FIFA Quality shock-pad turf replaced in 2026',
      '200-lux anti-glare LED floodlights on all pitches',
      'Instant WhatsApp pass and Google Calendar invite',
      '30% UPI advance online, balance at the counter',
    ],
    facilities: [
      'LED Floodlights',
      'Covered Dugouts',
      'Shower & Locker Rooms',
      'RO Drinking Water',
      'Free Car & Bike Parking',
      'Bibs, Match Balls & Stumps',
      'First Aid Kit',
      'Cafe & Recovery Drinks',
    ],
    banner: {
      is_active: true,
      title: 'Weekday Happy Hours: Flat 20% OFF between 11 AM and 4 PM',
      subtitle: 'Auto-applied on afternoon slots. Use code MONSOON20 for an extra Rs. 150 off evening games.',
      image_url: '/blog/local-seo-maps-turf.jpg',
      cta_text: 'Book a slot now',
      cta_url: 'https://bookturfly.in/demo-website#book',
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2027-12-31T23:59:59.000Z',
      offer_code: 'MONSOON20',
    },
    courts: [
      {
        id: 'court-greenlane-1',
        name: 'Pitch 01 - East 5v5 Arena',
        description: '50mm FIFA monofilament turf with rebound boards and covered team dugouts.',
        supportedSports: ['football-5'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1000,
        weekendRupees: 1300,
        peakRupees: 1500,
      },
      {
        id: 'court-greenlane-2',
        name: 'Pitch 02 - Championship 7v7',
        description: 'Full 7-a-side floodlit ground with 8-foot tournament goals and spectator gallery.',
        supportedSports: ['football-7', 'football-5'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1400,
        weekendRupees: 1800,
        peakRupees: 2000,
      },
      {
        id: 'court-greenlane-3',
        name: 'Box 03 - Super Over Cricket Cage',
        description: '32-foot high-tensile roof net with dual bowling machine ports and LED sight-screen.',
        supportedSports: ['box-cricket'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1100,
        weekendRupees: 1400,
        peakRupees: 1600,
      },
    ],
    offers: [
      {
        title: 'Midday Happy Hours (20% OFF)',
        description: 'Every Monday to Friday between 11:00 AM and 4:00 PM on all three courts.',
        badge: 'Auto-applied',
        validUntil: '2027-12-31',
      },
      {
        title: 'Corporate 10-Hour Monthly Pass',
        description: 'Lock a weekly prime-time slot for your office team with GST billing and priority reschedule.',
        badge: 'Save 15%',
        validUntil: '2027-12-31',
      },
    ],
    events: [
      {
        title: 'Friday Under-Lights 5v5 Corporate Cup',
        description: '16-team knockout format with certified referees, live stats and winners trophy.',
        schedule: 'Every second Friday, 7:00 PM onwards',
      },
      {
        title: 'Sunday Box Cricket Super League',
        description: '8-over soft-ball tournament for 8-player squads.',
        schedule: 'Sundays, 8:00 AM to 2:00 PM',
      },
    ],
    coaching: {
      title: 'Greenlane Junior & Adult Football Academy',
      description: 'AIFF D-License coaches running morning and after-school batches for ages 6 to 17, plus adult tactical fitness.',
      programs: [
        'U-10 & U-14 Grassroots Foundation (Tue, Thu, Sat - 4:30 PM)',
        'U-17 Competitive Squad Training (Mon, Wed, Fri - 5:00 PM)',
        'Adult Morning Conditioning & Small-Sided Games (6:30 AM)',
      ],
    },
    rules: [
      'Arrive 10 minutes before your slot; slots start and end on the hour.',
      'Only turf studs (TF), indoor flats or running shoes allowed. Metal studs are strictly prohibited.',
      'Match balls, bibs and box-cricket bats are included at the counter.',
      'Free cancellation up to 12 hours before kick-off; rescheduling allowed up to 6 hours before.',
    ],
    faq: [
      {
        question: 'Do I need to pay the full amount online?',
        answer: 'No. You can confirm your slot by paying a 30% UPI advance online and settle the remaining 70% at the venue by cash or UPI, or choose Pay at Venue.',
      },
      {
        question: 'What happens if it rains heavily during our slot?',
        answer: 'If heavy rain makes an uncovered pitch unplayable, our manager issues an immediate reschedule or full credit for your next game.',
      },
      {
        question: 'Can we book 90 minutes or 2 consecutive hours?',
        answer: 'Yes. Select two or three consecutive slots in the calendar below and they are held together under one booking pass.',
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        customerName: 'Karthik R.',
        rating: 5,
        comment: 'Best shock-pad turf in Indiranagar. Zero knee strain, bright floodlights and the WhatsApp pass makes sharing with our 14-player group super easy.',
        sportSlug: 'football-7',
        createdAt: '2026-10-18T18:30:00.000Z',
        ownerReply: 'Thanks Karthik! See your squad this Thursday at 8 PM on Pitch 02.',
      },
      {
        id: 'rev-2',
        customerName: 'Sneha & Team Cred',
        rating: 5,
        comment: 'Booked 3 hours for our Friday office box-cricket tournament. Instant receipt and zero confusion at the gate.',
        sportSlug: 'box-cricket',
        createdAt: '2026-10-09T16:15:00.000Z',
        ownerReply: null,
      },
      {
        id: 'rev-3',
        customerName: 'Mohammed Faiz',
        rating: 5,
        comment: 'Clean washrooms, plenty of parking inside Gate B, and accurate online slot calendar.',
        sportSlug: 'football-5',
        createdAt: '2026-09-28T20:00:00.000Z',
        ownerReply: null,
      },
    ],
  },
  {
    id: 'marinedrive',
    badge: 'Rooftop Box Cricket',
    name: 'Skyline Turf & Box Cricket Club',
    slug: 'skylineturf',
    customDomain: 'book.skylineturf.in',
    tagline: 'Mumbai rooftop box cricket and 6-a-side football with sea-breeze night sessions.',
    headline: 'Under the Mumbai skyline. High-netted box cricket until midnight.',
    subheadline:
      'Direct venue booking with zero aggregator commission. Pick your cage, split the advance on UPI, and share the pass with your squad.',
    about:
      'Skyline Turf & Box Cricket Club sits on a custom-engineered rooftop deck in Lower Parel, Mumbai. Built for corporate box cricket leagues and fast 6v6 football, our dual cages feature 35-foot weather-proof netting, acoustic turf padding, and a players lounge.',
    locality: 'Lower Parel',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400013',
    address: 'Roof Deck, Trade View Mill Compound, Senapati Bapat Marg, Lower Parel',
    landmark: 'Next to Kamala Mills Gate 4',
    parkingInstructions: 'Valet and mill-compound pay-and-park available 24/7; take Lift 3 directly to the Roof Deck.',
    lat: 19.0022,
    lng: 72.8267,
    publicPhone: '+91 98201 44556',
    publicEmail: 'desk@skylineturf.in',
    startingPriceRupees: 1400,
    paymentPolicy: 'advance_online',
    advancePercent: 30,
    cancellationHours: 24,
    refundPercentage: 100,
    rescheduleHours: 12,
    rainPolicy: 'Monsoon-covered roof net on Cage 01; full reschedule credit if high winds halt play.',
    logoUrl: '/demo/crest-marinedrive.svg',
    heroImageUrl: '/blog/revenue-pricing-turf.jpg',
    galleryImages: [
      '/blog/revenue-pricing-turf.jpg',
      '/blog/social-whatsapp-turf.jpg',
      '/blog/local-seo-maps-turf.jpg',
    ],
    templateId: 'big-type',
    palette: 'heritage',
    mode: 'dark',
    accent: '#f5c451',
    fontPair: 'editorial-poster',
    radiusStyle: 'sharp',
    heroStyle: 'poster',
    sports: ['box-cricket', 'football-5'],
    highlights: [
      '35-foot rooftop box cricket cages in Lower Parel',
      'Monsoon-ready all-weather synthetic pitch',
      'Corporate invoice & tournament packages available',
      'Open 6:00 AM to 1:00 AM all week',
    ],
    facilities: [
      '35ft High Netting',
      'Air-Conditioned Lounge',
      'Changing & Shower Suites',
      'Scoreboard & PA System',
      'Valet Parking Access',
      'Cricket Bats, Balls & Stumps',
    ],
    banner: {
      is_active: true,
      title: 'Corporate Box Cricket Nights: Book 2 Hours, Get 30 Mins Free',
      subtitle: 'Valid Monday to Thursday on Cage 01 and Cage 02. Use code MUMBAI20 at checkout.',
      image_url: '/blog/revenue-pricing-turf.jpg',
      cta_text: 'Reserve your cage',
      cta_url: 'https://bookturfly.in/demo-website#book',
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2027-12-31T23:59:59.000Z',
      offer_code: 'MUMBAI20',
    },
    courts: [
      {
        id: 'court-skyline-1',
        name: 'Cage 01 - Monsoon Covered Box Cricket',
        description: '110x55ft covered rooftop turf with dual bowling crease and digital scoreboard.',
        supportedSports: ['box-cricket', 'football-5'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1500,
        weekendRupees: 2000,
        peakRupees: 2200,
      },
      {
        id: 'court-skyline-2',
        name: 'Cage 02 - Sea-Breeze Open Turf',
        description: 'Open-sky floodlit rooftop arena for 6v6 football and 8-a-side box cricket.',
        supportedSports: ['box-cricket', 'football-5'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1400,
        weekendRupees: 1800,
        peakRupees: 2000,
      },
    ],
    offers: [
      {
        title: 'Afternoon Turf Rate (Rs. 999/hr)',
        description: 'Flat Rs. 999 per hour between 12:00 PM and 4:00 PM on weekdays.',
        badge: 'Weekday deal',
        validUntil: '2027-12-31',
      },
    ],
    events: [
      {
        title: 'Kamala Mills Corporate Box Cricket Cup',
        description: '24 corporate teams, live commentary, food stalls and cash prizes.',
        schedule: 'Last Saturday of every month',
      },
    ],
    coaching: {
      title: 'Skyline Cricket Nets & Fielding Clinics',
      description: 'Video-assisted bowling and power-hitting sessions with Mumbai club cricketers.',
      programs: ['Morning Power-Hitting Lab (7:00 AM)', 'Junior Box Cricket Camp (4:00 PM)'],
    },
    rules: [
      'Non-marking trainers or turf shoes only.',
      'Soft tennis/turf cricket balls are provided; hard leather balls are not permitted in the box cages.',
    ],
    faq: [
      {
        question: 'Is Cage 01 playable during Mumbai monsoon rains?',
        answer: 'Yes. Cage 01 has a full translucent rain canopy and perimeter drainage so games run through monsoon showers.',
      },
      {
        question: 'Do you provide GST receipts for corporate bookings?',
        answer: 'Yes. Every booking generates an instant receipt pass, and our desk issues formal GST invoices for corporate teams.',
      },
    ],
    reviews: [
      {
        id: 'rev-m1',
        customerName: 'Rohan Mehta',
        rating: 5,
        comment: 'Playing under the Lower Parel skyline at 10 PM is unmatched. Super smooth booking page.',
        sportSlug: 'box-cricket',
        createdAt: '2026-10-12T21:00:00.000Z',
        ownerReply: 'Appreciate it Rohan! See your team next Wednesday.',
      },
    ],
  },
  {
    id: 'smashpoint',
    badge: 'Badminton & Indoor',
    name: 'SmashPoint Pro Badminton Centre',
    slug: 'smashpoint',
    customDomain: 'book.smashpointclub.in',
    tagline: '6 BWF-grade synthetic courts with teakwood cushioning in Gachibowli, Hyderabad.',
    headline: 'Six indoor BWF courts. Zero glare. Book your court by the hour.',
    subheadline:
      'Real-time court availability for badminton and pickleball. No membership required for hourly play.',
    about:
      'SmashPoint Pro Badminton Centre in Gachibowli features six BWF-approved 7.5mm synthetic mats laid over a double-layer kilned teakwood subfloor. Designed for tournament players and corporate regulars alike, the hall maintains draft-free ventilation and shadowless side-mounted LED luminaires.',
    locality: 'Gachibowli',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500032',
    address: 'Plot 18, Financial District Service Road, Gachibowli',
    landmark: '500m from Wipro Circle towards Kokapet',
    parkingInstructions: 'Surface parking for 40 cars and 60 two-wheelers right in front of the hall.',
    lat: 17.4401,
    lng: 78.3489,
    publicPhone: '+91 90001 77889',
    publicEmail: 'hello@smashpointclub.in',
    startingPriceRupees: 450,
    paymentPolicy: 'full_online',
    advancePercent: 100,
    cancellationHours: 6,
    refundPercentage: 100,
    rescheduleHours: 4,
    rainPolicy: '100% indoor all-weather arena; games are never affected by rain.',
    logoUrl: '/demo/crest-greenlane.svg',
    heroImageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=82',
    galleryImages: [
      'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=82',
      '/blog/brand-setup-turf.jpg',
      '/blog/social-whatsapp-turf.jpg',
    ],
    templateId: 'fresh-pitch',
    palette: 'pitch',
    mode: 'light',
    accent: '#1b6b4a',
    fontPair: 'pitch-modern',
    radiusStyle: 'round',
    heroStyle: 'split',
    sports: ['badminton', 'tennis'],
    highlights: [
      '6 BWF-certified synthetic mats over teakwood subfloor',
      'Shadow-free side-mounted 400-lux tournament lighting',
      'Yonex stringing station and pro-shop on site',
      'Instant hourly court booking from Rs. 450',
    ],
    facilities: [
      'BWF Synthetic Mats',
      'Teakwood Shock Subfloor',
      'Racquet Stringing & Rental',
      'Showers & Lockers',
      'RO Water Refill',
      'Ample Car Parking',
    ],
    banner: {
      is_active: true,
      title: 'Off-Peak Morning & Afternoon Courts at Rs. 360/hr',
      subtitle: 'Book between 9:00 AM and 4:00 PM on weekdays. Use code SMASH20 for 20% off.',
      image_url: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=82',
      cta_text: 'Pick a court',
      cta_url: 'https://bookturfly.in/demo-website#book',
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2027-12-31T23:59:59.000Z',
      offer_code: 'SMASH20',
    },
    courts: [
      {
        id: 'court-smash-1',
        name: 'Court 01 - BWF Championship Mat',
        description: 'Center-hall tournament court with 9m clear ceiling height.',
        supportedSports: ['badminton'],
        defaultDurationMinutes: 60,
        weekdayRupees: 450,
        weekendRupees: 550,
        peakRupees: 600,
      },
      {
        id: 'court-smash-2',
        name: 'Court 02 - BWF Championship Mat',
        description: 'Synthetic mat over double-batten teakwood shock floor.',
        supportedSports: ['badminton'],
        defaultDurationMinutes: 60,
        weekdayRupees: 450,
        weekendRupees: 550,
        peakRupees: 600,
      },
      {
        id: 'court-smash-3',
        name: 'Court 03 - Pro Pickleball & Badminton',
        description: 'Dual-line acrylic/synthetic court for 4-player pickleball or badminton.',
        supportedSports: ['badminton', 'tennis'],
        defaultDurationMinutes: 60,
        weekdayRupees: 500,
        weekendRupees: 650,
        peakRupees: 700,
      },
    ],
    offers: [
      {
        title: 'Happy Hours (9 AM - 4 PM)',
        description: '20% off all courts Monday to Friday during daytime hours.',
        badge: '20% OFF',
        validUntil: '2027-12-31',
      },
    ],
    events: [
      {
        title: 'Hyderabad IT Doubles Open',
        description: 'Men, Women and Mixed Doubles feather-shuttle tournament.',
        schedule: 'First Sunday of every month',
      },
    ],
    coaching: {
      title: 'SmashPoint Badminton Academy',
      description: 'SAI-certified coaches with multi-shuttle drills and footwork conditioning.',
      programs: ['Kids Batch (4:00 PM - 6:00 PM)', 'Adult Intermediate Batch (7:00 AM - 8:30 AM)'],
    },
    rules: [
      'Non-marking gum-sole badminton shoes are compulsory on all mats. Barefoot or running shoes are not allowed.',
      'Up to 6 players permitted per court per hour.',
    ],
    faq: [
      {
        question: 'Can we rent non-marking shoes and racquets at the venue?',
        answer: 'Yes. Sanitized non-marking shoes (sizes UK 4 to 12) and carbon-graphite racquets are available at the counter.',
      },
    ],
    reviews: [
      {
        id: 'rev-s1',
        customerName: 'Pranav Reddy',
        rating: 5,
        comment: 'Zero glare from the lights and true wood-sprung bounce underneath the mats. Best courts in Gachibowli.',
        sportSlug: 'badminton',
        createdAt: '2026-10-15T19:00:00.000Z',
        ownerReply: 'Thank you Pranav!',
      },
    ],
  },
  {
    id: 'royalpitch',
    badge: 'Cricket & Multi-Sport',
    name: 'Madras Royal Pitch & Nets',
    slug: 'royalpitch',
    customDomain: 'book.royalpitch.in',
    tagline: 'Heritage cricket nets, bowling machines and 7-a-side turf in Anna Nagar, Chennai.',
    headline: 'Classic cricket heritage meets live slot booking.',
    subheadline:
      'Reserve astro-turf cricket nets, bowling machine lanes or the main 7-a-side ground directly from the venue.',
    about:
      'Madras Royal Pitch & Nets brings club-grade cricket practice and 7v7 turf football to Anna Nagar, Chennai. Whether you are facing 140kph on our automated bowling machine or hosting a weekend 8-a-side turf match, every lane and pitch is maintained daily.',
    locality: 'Anna Nagar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    address: '2nd Avenue Main Road, Block Y, Anna Nagar',
    landmark: 'Near Anna Nagar Tower Park Entrance',
    parkingInstructions: 'Free shaded parking along the private service lane inside the compound.',
    lat: 13.085,
    lng: 80.2101,
    publicPhone: '+91 94440 88990',
    publicEmail: 'bookings@royalpitch.in',
    startingPriceRupees: 700,
    paymentPolicy: 'pay_at_venue',
    advancePercent: 30,
    cancellationHours: 12,
    refundPercentage: 100,
    rescheduleHours: 4,
    rainPolicy: 'Immediate reschedule if northeast monsoon showers interrupt play.',
    logoUrl: '/demo/crest-marinedrive.svg',
    heroImageUrl: '/blog/brand-setup-turf.jpg',
    galleryImages: [
      '/blog/brand-setup-turf.jpg',
      'https://images.unsplash.com/photo-1570498839593-e565b39455fc?auto=format&fit=crop&w=1400&q=82',
      '/blog/revenue-pricing-turf.jpg',
    ],
    templateId: 'classic-cricket',
    palette: 'paper',
    mode: 'light',
    accent: '#15543a',
    fontPair: 'classic-editorial',
    radiusStyle: 'soft',
    heroStyle: 'editorial',
    sports: ['cricket', 'box-cricket', 'football-7'],
    highlights: [
      '4 full-length run-up cricket practice nets',
      'Automated spin & pace bowling machine lane',
      'Full 7-a-side turf oval for evening matches',
      'Pay at venue or UPI advance',
    ],
    facilities: [
      'Bowling Machine',
      'Full Run-up Nets',
      'Floodlit Oval',
      'Pavilion Seating',
      'Drinking Water',
      'Parking',
    ],
    banner: {
      is_active: true,
      title: 'Morning Practice Nets: Flat 20% OFF from 6 AM to 11 AM',
      subtitle: 'Ideal for club batters and bowlers. Use code CHENNAI20 at checkout.',
      image_url: '/blog/brand-setup-turf.jpg',
      cta_text: 'Book a net',
      cta_url: 'https://bookturfly.in/demo-website#book',
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2027-12-31T23:59:59.000Z',
      offer_code: 'CHENNAI20',
    },
    courts: [
      {
        id: 'court-royal-1',
        name: 'Main Oval - 7v7 Football & Box Cricket',
        description: 'Lush floodlit turf ground for 7-a-side football and 10-a-side turf cricket.',
        supportedSports: ['box-cricket', 'football-7'],
        defaultDurationMinutes: 60,
        weekdayRupees: 1200,
        weekendRupees: 1500,
        peakRupees: 1700,
      },
      {
        id: 'court-royal-2',
        name: 'Lane 01 - Pro Bowling Machine Net',
        description: 'Astro-turf crease with 180-ball automated pace and spin feeder.',
        supportedSports: ['cricket'],
        defaultDurationMinutes: 60,
        weekdayRupees: 700,
        weekendRupees: 900,
        peakRupees: 1000,
      },
    ],
    offers: [
      {
        title: 'Early Bird Cricket Net Pack',
        description: '20% off weekday morning practice nets before 11:00 AM.',
        badge: 'Morning special',
        validUntil: '2027-12-31',
      },
    ],
    events: [
      {
        title: 'Anna Nagar Weekend Turf Trophy',
        description: '12-team tennis-ball turf cricket championship.',
        schedule: 'Every Sunday, 7:00 AM',
      },
    ],
    coaching: {
      title: 'Royal Pitch Cricket Coaching',
      description: 'Video biomechanics and net sessions with former TNCA division players.',
      programs: ['Junior Cricket Batch (4:30 PM)', 'One-on-One Batting Lab (By appointment)'],
    },
    rules: [
      'Pads, helmet and abdomen guard are mandatory when using the leather-ball bowling machine lane.',
      'Arrive 10 minutes early for warm-up outside the nets.',
    ],
    faq: [
      {
        question: 'Does the bowling machine booking include an operator and balls?',
        answer: 'Yes. Every 60-minute machine lane slot includes a trained feeder operator and 30 machine balls.',
      },
    ],
    reviews: [
      {
        id: 'rev-r1',
        customerName: 'Ashwin Sundar',
        rating: 5,
        comment: 'True bounce on the astro-turf net and super clean facility right in Anna Nagar.',
        sportSlug: 'cricket',
        createdAt: '2026-10-05T14:00:00.000Z',
        ownerReply: 'Glad you enjoyed the session Ashwin!',
      },
    ],
  },
];

export interface DemoCustomizationState {
  presetId: DemoVenuePreset['id'];
  venueName: string;
  slug: string;
  useCustomDomain: boolean;
  customDomain: string;
  locality: string;
  city: string;
  tagline: string;
  headline: string;
  startingPriceRupees: number;
  paymentPolicy: 'advance_online' | 'full_online' | 'pay_at_venue';
  advancePercent: number;
  logoUrl: string;
  templateId: SiteTemplateId;
  palette: SitePaletteId;
  mode: SiteColorMode;
  fontPair: SiteFontPairId;
  radiusStyle: SiteRadiusStyle;
  heroStyle: SiteHeroStyle;
  bannerEnabled: boolean;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerOfferCode: string;
  enabledPages: VenueSitePageId[];
}

export type DemoSubPageId =
  | 'home'
  | 'about'
  | 'courts'
  | 'facilities'
  | 'pricing'
  | 'offers'
  | 'gallery'
  | 'location'
  | 'faq'
  | 'contact'
  | 'policies'
  | 'terms'
  | 'privacy'
  | 'book'
  | 'events'
  | 'coaching'
  | 'reviews'
  | 'rules';

export const DEMO_SUBPAGE_IDS: Exclude<DemoSubPageId, 'home'>[] = [
  'about',
  'courts',
  'facilities',
  'pricing',
  'offers',
  'gallery',
  'location',
  'faq',
  'contact',
  'policies',
  'terms',
  'privacy',
  'book',
  'events',
  'coaching',
  'reviews',
  'rules',
];

export const DEMO_SUBPAGE_META: Record<
  DemoSubPageId,
  { label: string; eyebrow: string; title: string; description: string }
> = {
  home: {
    label: 'Home',
    eyebrow: 'Full Venue Website',
    title: 'Home & Live Booking',
    description: 'Complete branded venue website with hero, live slot booking, courts, pricing, offers, gallery and location.',
  },
  about: {
    label: 'About',
    eyebrow: 'About the Venue',
    title: 'Our Story, Standards & Playing Experience',
    description: 'Learn about the turf surface, floodlight specifications, coaching academy and player reviews.',
  },
  courts: {
    label: 'Courts',
    eyebrow: 'Sports & Courts',
    title: 'Playing Areas, Surfaces & Court Specs',
    description: 'Explore every pitch, box-cricket cage and indoor court with hourly pricing and live availability.',
  },
  facilities: {
    label: 'Facilities',
    eyebrow: 'Amenities & Comfort',
    title: 'Venue Facilities, Parking & Equipment',
    description: 'Everything available on site including floodlights, dugouts, showers, drinking water, parking and match gear.',
  },
  pricing: {
    label: 'Pricing',
    eyebrow: 'Transparent Rate Card',
    title: 'Hourly Court Pricing & Happy Hours',
    description: 'Weekday, weekend and prime floodlight rates per court, plus midday happy-hour discounts.',
  },
  offers: {
    label: 'Offers',
    eyebrow: 'Offers & Happy Hours',
    title: 'Active Promotions, Happy Hours & Events',
    description: 'Current weekday happy hours, coupon codes and upcoming corporate or weekend tournaments.',
  },
  gallery: {
    label: 'Gallery',
    eyebrow: 'Venue Gallery',
    title: 'Photos & Views of the Playing Areas',
    description: 'Inspect the pitch markings, floodlights, high netting and indoor court flooring before you book.',
  },
  location: {
    label: 'Location',
    eyebrow: 'Location & Directions',
    title: 'Verified Address, Map, Parking & Contact',
    description: 'Get Google Maps directions, landmark details, parking instructions and direct venue contact numbers.',
  },
  faq: {
    label: 'FAQ',
    eyebrow: 'Frequently Asked Questions',
    title: 'Answers to Common Player Questions',
    description: 'Everything you need to know about advance UPI payments, rain policy, consecutive slots and footwear.',
  },
  contact: {
    label: 'Contact',
    eyebrow: 'Direct Venue Contact',
    title: 'Call, WhatsApp or Visit the Venue Desk',
    description: 'Reach the venue manager directly for group bookings, corporate tournaments or slot assistance.',
  },
  policies: {
    label: 'Policies',
    eyebrow: 'Cancellation & Refund Policy',
    title: 'Cancellation, Reschedule, Rain & Payment Policy',
    description: 'Clear, player-friendly rules on cancellation windows, refund percentages, rain credits and payment modes.',
  },
  terms: {
    label: 'Terms',
    eyebrow: 'Terms & Conditions',
    title: 'Venue Booking Terms & Ground Conduct',
    description: 'Contractual booking terms, permitted footwear, equipment responsibility and venue safety rules.',
  },
  privacy: {
    label: 'Privacy',
    eyebrow: 'Privacy Information',
    title: 'How Your Booking Details Are Protected',
    description: 'How player names and mobile numbers are used strictly for slot confirmation and kept private with opaque pass tokens.',
  },
  book: {
    label: 'Book Now',
    eyebrow: 'Direct Slot Booking',
    title: 'Select Your Court, Date & Time Slot',
    description: 'Real-time conflict-checked slot calendar with UPI advance or pay-at-venue checkout and instant booking pass.',
  },
  events: {
    label: 'Events',
    eyebrow: 'Tournaments & Leagues',
    title: 'Upcoming Leagues, Corporate Cups & Match Nights',
    description: 'Join scheduled tournaments and weekend leagues hosted at the venue.',
  },
  coaching: {
    label: 'Coaching',
    eyebrow: 'Academy & Coaching',
    title: 'Junior & Adult Coaching Programs',
    description: 'Structured training batches and skill clinics run by certified coaches at the venue.',
  },
  reviews: {
    label: 'Reviews',
    eyebrow: 'Verified Player Reviews',
    title: 'What Players Say About the Turf',
    description: 'Reviews from verified bookings with owner responses.',
  },
  rules: {
    label: 'Rules',
    eyebrow: 'Ground Rules',
    title: 'Footwear, Arrival & Fair-Play Rules',
    description: 'Essential venue rules to keep the turf safe and on schedule for every squad.',
  },
};

export function isDemoSubPageId(value: string): value is DemoSubPageId {
  return value === 'home' || (DEMO_SUBPAGE_IDS as string[]).includes(value);
}

export function initialCustomizationFromPreset(preset: DemoVenuePreset): DemoCustomizationState {
  return {
    presetId: preset.id,
    venueName: preset.name,
    slug: preset.slug,
    useCustomDomain: false,
    customDomain: preset.customDomain,
    locality: preset.locality,
    city: preset.city,
    tagline: preset.tagline,
    headline: preset.headline,
    startingPriceRupees: preset.startingPriceRupees,
    paymentPolicy: preset.paymentPolicy,
    advancePercent: preset.advancePercent,
    logoUrl: preset.logoUrl,
    templateId: preset.templateId,
    palette: preset.palette,
    mode: preset.mode,
    fontPair: preset.fontPair,
    radiusStyle: preset.radiusStyle,
    heroStyle: preset.heroStyle,
    bannerEnabled: Boolean(preset.banner.is_active),
    bannerTitle: preset.banner.title || '',
    bannerSubtitle: preset.banner.subtitle || '',
    bannerOfferCode: preset.banner.offer_code || 'MONSOON20',
    enabledPages: [
      'about',
      'courts',
      'facilities',
      'pricing',
      'offers',
      'gallery',
      'location',
      'faq',
      'contact',
      'policies',
      'terms',
      'privacy',
    ],
  };
}

export function buildDemoProgramAndConfig(
  preset: DemoVenuePreset,
  state: DemoCustomizationState,
): {
  program: VenueWithProgram;
  siteConfig: SiteConfig;
  banner: VenuePromotionalBanner | null;
} {
  const priceDeltaRatio =
    preset.startingPriceRupees > 0 ? state.startingPriceRupees / preset.startingPriceRupees : 1;

  const courts: Court[] = preset.courts.map((c) => ({
    id: c.id,
    venue_id: `demo-${preset.id}`,
    name: c.name,
    description: c.description,
    supported_sports: c.supportedSports,
    default_duration_minutes: c.defaultDurationMinutes,
    buffer_minutes: 0,
    is_active: true,
  }));

  const hours: OperatingHours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    open_time: '06:00',
    close_time: '23:00',
    is_closed: false,
  }));

  const priceRules: PriceRule[] = [];
  preset.courts.forEach((c, idx) => {
    const weekdayPaise = Math.max(200, Math.round((c.weekdayRupees * priceDeltaRatio) / 50) * 50) * 100;
    const weekendPaise = Math.max(200, Math.round((c.weekendRupees * priceDeltaRatio) / 50) * 50) * 100;
    const peakPaise = Math.max(200, Math.round((c.peakRupees * priceDeltaRatio) / 50) * 50) * 100;
    priceRules.push(
      {
        id: `rule-${idx}-weekday`,
        venue_id: `demo-${preset.id}`,
        court_id: c.id,
        name: `${c.name.split(' - ')[0]} Weekday Day`,
        rule_type: 'weekday',
        days_of_week: [1, 2, 3, 4, 5],
        start_time: '06:00',
        end_time: '17:00',
        price_per_hour_paise: weekdayPaise,
        priority: 10,
        is_active: true,
      },
      {
        id: `rule-${idx}-peak`,
        venue_id: `demo-${preset.id}`,
        court_id: c.id,
        name: `${c.name.split(' - ')[0]} Prime Floodlight`,
        rule_type: 'peak_hours',
        days_of_week: [0, 1, 2, 3, 4, 5, 6],
        start_time: '17:00',
        end_time: '23:00',
        price_per_hour_paise: peakPaise,
        priority: 30,
        is_active: true,
      },
      {
        id: `rule-${idx}-weekend`,
        venue_id: `demo-${preset.id}`,
        court_id: c.id,
        name: `${c.name.split(' - ')[0]} Weekend Morning`,
        rule_type: 'weekend',
        days_of_week: [0, 6],
        start_time: '06:00',
        end_time: '17:00',
        price_per_hour_paise: weekendPaise,
        priority: 20,
        is_active: true,
      },
    );
  });

  const reviews: ReviewRow[] = preset.reviews.map((r) => ({
    id: r.id,
    venue_id: `demo-${preset.id}`,
    customer_name: r.customerName,
    rating: r.rating,
    comment: r.comment,
    sport_slug: r.sportSlug,
    verified_booking: true,
    owner_reply: r.ownerReply,
    created_at: r.createdAt,
  }));

  const banner: VenuePromotionalBanner | null = state.bannerEnabled
    ? {
        is_active: true,
        title: state.bannerTitle || preset.banner.title,
        subtitle: state.bannerSubtitle || preset.banner.subtitle,
        image_url: preset.banner.image_url,
        cta_text: 'Book a slot now',
        cta_url: 'https://bookturfly.in/demo-website#book',
        starts_at: '2026-01-01T00:00:00.000Z',
        ends_at: '2027-12-31T23:59:59.000Z',
        offer_code: state.bannerOfferCode || 'MONSOON20',
      }
    : null;

  const venue: PublicVenue = {
    id: `demo-${preset.id}`,
    slug: state.slug || preset.slug,
    name: state.venueName || preset.name,
    status: 'approved',
    tagline: state.tagline || preset.tagline,
    about: preset.about,
    locality: state.locality || preset.locality,
    city: state.city || preset.city,
    state: preset.state,
    pincode: preset.pincode,
    address: preset.address,
    landmark: preset.landmark,
    parking_instructions: preset.parkingInstructions,
    google_maps_url: `https://www.google.com/maps/dir/?api=1&destination=${preset.lat},${preset.lng}`,
    directions_url: `https://www.google.com/maps/dir/?api=1&destination=${preset.lat},${preset.lng}`,
    lat: preset.lat,
    lng: preset.lng,
    rating: 4.9,
    review_count: preset.reviews.length,
    starting_price_paise: Math.max(200, state.startingPriceRupees) * 100,
    cover_image: preset.heroImageUrl,
    gallery_images: preset.galleryImages,
    public_phone: preset.publicPhone,
    public_email: preset.publicEmail,
    amenities: preset.facilities.map((label, i) => ({
      key: `amenity-${i}`,
      label,
      icon: 'Check',
      available: true,
    })),
    whatsapp_greeting: `Hi! I want to book a slot at ${state.venueName || preset.name}.`,
    sports: preset.sports,
    cancellation_hours: preset.cancellationHours,
    refund_percentage: preset.refundPercentage,
    reschedule_hours: preset.rescheduleHours,
    rain_policy: preset.rainPolicy,
    payment_policy: state.paymentPolicy,
    advance_percent: state.advancePercent,
    verified: true,
    featured: true,
    theme_color: preset.accent,
    logo_url: state.logoUrl || preset.logoUrl,
    logo_light_url: state.logoUrl || preset.logoUrl,
    logo_dark_url: state.logoUrl || preset.logoUrl,
    promotional_banner: banner,
    site_pages: { enabled: state.enabledPages },
    timezone: 'Asia/Kolkata',
  };

  const sectionToggles = SITE_SECTION_IDS.reduce((acc, id) => {
    acc[id] = true;
    return acc;
  }, {} as SiteSectionToggles);

  const siteConfig: SiteConfig = {
    version: SITE_CONFIG_VERSION,
    templateId: state.templateId,
    palette: state.palette,
    accent: preset.accent,
    mode: state.mode,
    fontPair: state.fontPair,
    radiusStyle: state.radiusStyle,
    heroStyle: state.heroStyle,
    sectionOrder: [...SITE_SECTION_IDS],
    sectionToggles,
    content: {
      headline: state.headline || preset.headline,
      subheadline: preset.subheadline,
      about: preset.about,
      highlights: preset.highlights,
      facilities: preset.facilities,
      offers: preset.offers,
      events: preset.events,
      coaching: preset.coaching,
      rules: preset.rules,
      faq: preset.faq,
      seoTitle: `${venue.name} - ${venue.locality}, ${venue.city}`,
      seoDescription: venue.tagline,
      contact: {
        phone: preset.publicPhone,
        whatsapp: preset.publicPhone,
        email: preset.publicEmail,
        address: `${preset.address}, ${venue.locality}, ${venue.city} ${preset.pincode}`,
        mapsUrl: venue.google_maps_url,
      },
    },
    media: {
      logoUrl: state.logoUrl || preset.logoUrl,
      heroImageUrl: preset.heroImageUrl,
      gallery: preset.galleryImages,
    },
    social: {
      instagram: 'https://instagram.com/turfly.in',
      website: `https://${state.useCustomDomain ? state.customDomain : `${venue.slug}.bookturfly.in`}`,
    },
    language: 'en',
  };

  return {
    program: {
      venue,
      courts,
      hours,
      price_rules: priceRules,
      reviews,
      branding: siteConfig,
      preview: false,
    },
    siteConfig,
    banner,
  };
}
