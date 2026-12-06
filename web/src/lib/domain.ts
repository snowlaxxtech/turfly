export type SportType =
  | 'football-5'
  | 'football-7'
  | 'cricket'
  | 'box-cricket'
  | 'badminton'
  | 'tennis'
  | 'volleyball'
  | 'basketball';

export interface SportInfo {
  slug: SportType;
  name: string;
  icon: string;
  description: string;
  popularTeamSizes: number[];
}

export const SPORTS: SportInfo[] = [
  { slug: 'football-5', name: 'Football 5v5', icon: 'Activity', description: '5v5 artificial turf football pitch with rebound boards', popularTeamSizes: [5, 10] },
  { slug: 'football-7', name: 'Football 7v7', icon: 'Activity', description: '7v7 large turf football field with tournament goals', popularTeamSizes: [7, 14] },
  { slug: 'cricket', name: 'Cricket', icon: 'Target', description: 'Standard turf cricket pitch with bowling crease', popularTeamSizes: [11, 22] },
  { slug: 'box-cricket', name: 'Box Cricket', icon: 'Shield', description: 'Enclosed netted box cricket arena with soft-ball rules', popularTeamSizes: [6, 8, 12] },
  { slug: 'badminton', name: 'Badminton', icon: 'Wind', description: 'BWF standard wooden/synthetic indoor court', popularTeamSizes: [2, 4] },
  { slug: 'tennis', name: 'Tennis', icon: 'CircleDot', description: 'All-weather hard/turf tennis court', popularTeamSizes: [2, 4] },
  { slug: 'volleyball', name: 'Volleyball', icon: 'Crosshair', description: 'Sand/synthetic cushioned volleyball court', popularTeamSizes: [6, 12] },
  { slug: 'basketball', name: 'Basketball', icon: 'Flame', description: 'FIBA standard full court with hydraulic hoops', popularTeamSizes: [5, 10] },
];

export function sportName(slug: string): string {
  const found = SPORTS.find((s) => s.slug === slug);
  if (found) return found.name;
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export type VenueStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'suspended';

export interface OperatingHours {
  weekday: number; // 0 = Sunday ... 6 = Saturday
  open_time: string; // "06:00"
  close_time: string;
  is_closed?: boolean;
}

export interface Court {
  id: string;
  venue_id: string;
  name: string;
  description?: string;
  supported_sports: string[];
  default_duration_minutes: number;
  buffer_minutes: number;
  is_active: boolean;
}

export type PriceRuleType = 'default' | 'weekday' | 'weekend' | 'peak_hours' | 'special_date';

export interface PriceRule {
  id: string;
  venue_id: string;
  court_id?: string;
  name: string;
  rule_type: PriceRuleType;
  days_of_week?: number[];
  start_time?: string;
  end_time?: string;
  start_date?: string;
  end_date?: string;
  price_per_hour_paise: number;
  priority: number;
  is_active: boolean;
}

export interface PublicVenue {
  id: string;
  slug: string;
  name: string;
  status: VenueStatus;
  tagline: string;
  about: string;
  locality: string;
  city: string;
  state: string;
  address: string;
  google_maps_url: string;
  lat: number;
  lng: number;
  rating: number;
  review_count: number;
  starting_price_paise: number;
  cover_image: string;
  gallery_images: string[];
  gallery_urls?: string[] | null;
  panorama_360_url?: string | null;
  google_maps_embed_url?: string | null;
  google_maps_directions_url?: string | null;
  public_phone: string;
  public_email: string;
  amenities: { key: string; label: string; icon: string; available: boolean }[];
  whatsapp_greeting: string;
  sports: string[];
  cancellation_hours: number;
  refund_percentage: number;
  rain_policy: string;
  verified: boolean;
  featured?: boolean;
  theme_color?: string;
  logo_url?: string;
  logo_light_url?: string | null;
  logo_dark_url?: string | null;
  favicon_url?: string | null;
  social_links?: Record<string, string>;
  seo_title?: string;
  seo_description?: string;
  timezone?: string;
  pincode?: string | null;
  landmark?: string | null;
  google_place_id?: string | null;
  directions_url?: string | null;
  parking_instructions?: string | null;
  payment_policy?: 'pay_at_venue' | 'full_online' | 'advance_online';
  advance_percent?: number | null;
  reschedule_hours?: number;
  promotional_banner?: VenuePromotionalBanner | null;
  site_pages?: VenueSitePages | null;
}

export interface VenuePromotionalBanner {
  is_active?: boolean;
  title?: string | null;
  subtitle?: string | null;
  image_url?: string | null;
  cta_text?: string | null;
  cta_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  offer_code?: string | null;
}

export type VenueSitePageId =
  | 'about'
  | 'facilities'
  | 'courts'
  | 'pricing'
  | 'offers'
  | 'gallery'
  | 'location'
  | 'faq'
  | 'policies'
  | 'terms'
  | 'privacy'
  | 'contact';

export interface VenueSitePages {
  enabled?: VenueSitePageId[];
}

export type SlotStatus = 'available' | 'held' | 'booked' | 'blocked' | 'past';

export interface TimeSlot {
  slot_id: string;
  court_id: string;
  court_name: string;
  date_str: string; // YYYY-MM-DD (venue-local)
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  status: SlotStatus;
  is_peak_hour?: boolean;
}

export type BookingStatus =
  | 'held'
  | 'pending_payment'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'cancelled_by_customer'
  | 'cancelled_by_venue'
  | 'expired'
  | 'no_show';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'pay_at_venue';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet' | 'pay_at_venue';

export interface BookingRow {
  id: string;
  public_code: string;
  venue_id: string;
  court_id: string;
  sport_slug: string;
  starts_at: string;
  ends_at: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  team_size: number | null;
  status: BookingStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  amount_paise: number;
  total_amount_paise: number;
  booking_source: string;
  created_at: string;
}

export interface ReviewRow {
  id: string;
  venue_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  sport_slug: string | null;
  verified_booking: boolean;
  owner_reply: string | null;
  created_at: string;
}

export interface VenueClosure {
  id: string;
  venue_id: string;
  court_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string;
}
