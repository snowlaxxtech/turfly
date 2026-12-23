import { SPORTS as DOMAIN_SPORTS } from '@/lib/domain';
import type { VenueThemeId } from '@/lib/venue-theme';
import type { OnboardingData } from './types';

export const SPORTS = DOMAIN_SPORTS.map((sport) => [sport.slug, sport.name] as const);

export const FEATURED_SPORT_SLUGS = new Set<string>(
  DOMAIN_SPORTS.filter((sport) => sport.featured).map((sport) => sport.slug),
);

export const AMENITIES = [
  ['floodlights', 'Floodlights'],
  ['parking', 'Parking'],
  ['washroom', 'Washroom'],
  ['changing_room', 'Changing room'],
  ['drinking_water', 'Drinking water'],
  ['shower', 'Shower'],
  ['equipment_rental', 'Equipment rental'],
  ['cafe', 'Cafe'],
  ['seating', 'Seating'],
  ['first_aid', 'First aid'],
  ['covered', 'Indoor / covered'],
] as const;

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const SPORT_LABELS: Record<string, string> = Object.fromEntries(SPORTS.map(([value, label]) => [value, label]));

export const BUSINESS_TYPES = [
  ['individual', 'Individual'],
  ['proprietorship', 'Proprietorship'],
  ['partnership', 'Partnership'],
  ['llp', 'LLP'],
  ['private_limited', 'Private limited'],
  ['other', 'Other'],
] as const;

export const VENUE_CATEGORIES = [
  ['football', 'Football turf'],
  ['box-cricket', 'Box cricket'],
  ['cricket', 'Cricket ground'],
  ['cricket-nets', 'Cricket nets & academy'],
  ['pickleball', 'Pickleball / Padel'],
  ['badminton', 'Badminton'],
  ['tennis', 'Tennis / Squash'],
  ['basketball', 'Basketball'],
  ['volleyball', 'Volleyball'],
  ['swimming-pool', 'Swimming pool'],
  ['sports-club', 'Sports club / Cue sports'],
  ['multiple', 'Multi-sport'],
  ['other', 'Other'],
] as const;

export const DEFAULT_BUSINESS = {
  owner_name: '',
  business_name: '',
  legal_name: '',
  business_type: 'proprietorship',
  contact_phone: '',
  language: 'en',
};

export const DEFAULT_VENUE = {
  venue_name: '',
  category: 'multiple',
  description: '',
  established_year: undefined as number | undefined,
  contact_phone: '',
  website: '',
  address_line: '',
  locality: '',
  city: '',
  state: '',
  pincode: '',
  landmark: '',
  google_maps_url: '',
  google_business_status: 'not_sure',
  google_business_url: '',
  google_review_url: '',
  lat: '' as number | string,
  lng: '' as number | string,
  map_confirmed: false,
};

export const DEFAULT_COURTS = [
  { name: 'Court 1', sport: 'football-5', indoor: false, duration: 60, buffer_minutes: 0, is_active: true },
];

export const DEFAULT_HOURS = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  open: '06:00',
  close: '23:00',
  closed: false,
}));

export const DEFAULT_PRICING = { weekday_paise: 80000, weekend_paise: 95000, duration: 60 };

export const DEFAULT_ASSETS = {
  cover_image: '',
  gallery_images: [] as string[],
  logo_url: '',
  amenities: [] as Array<{ key: string; label: string; available: boolean }>,
};

export const DEFAULT_BRANDING = {
  theme: 'field-green' as VenueThemeId,
  accent: '',
  sections: {} as Record<string, boolean>,
  socials: {} as Record<string, string>,
  seo_title: '',
  seo_description: '',
};

export const DEFAULT_POLICIES = {
  cancellation_hours: 4,
  refund_percentage: 100,
  reschedule_hours: 4,
  rain_policy: '',
  payment_policy: 'pay_at_venue',
  advance_percent: 25,
};

export const DEFAULT_DECLARATIONS = { accurate: false, photo_rights: false, terms: false };

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function mergeRecord<T extends Record<string, any>>(base: T, ...sources: any[]): T {
  return sources.reduce(
    (acc, source) => (isRecord(source) ? { ...acc, ...source } : acc),
    { ...base },
  ) as T;
}

export function emptyOnboardingData(): OnboardingData {
  return {
    business: { ...DEFAULT_BUSINESS },
    venue: { ...DEFAULT_VENUE },
    slug: '',
    sports: [],
    courts: DEFAULT_COURTS.map((court) => ({ ...court })),
    hours: DEFAULT_HOURS.map((hour) => ({ ...hour })),
    pricing: { ...DEFAULT_PRICING },
    assets: { ...DEFAULT_ASSETS, gallery_images: [], amenities: [] },
    branding: { ...DEFAULT_BRANDING, sections: {}, socials: {} },
    policies: { ...DEFAULT_POLICIES },
    declarations: { ...DEFAULT_DECLARATIONS },
  };
}
