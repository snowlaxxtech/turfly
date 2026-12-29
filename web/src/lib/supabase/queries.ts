import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import {
  supabaseServerClient,
  supabaseServerReadClient,
  type SupabaseClient,
} from '@/lib/supabase/clients';
import type { PublicVenue, Court, PriceRule, OperatingHours, ReviewRow } from '@/lib/domain';

export interface VenueWithProgram {
  venue: PublicVenue;
  courts: Court[];
  hours: OperatingHours[];
  price_rules: PriceRule[];
  reviews: ReviewRow[];
  branding?: any | null;
  preview?: boolean;
}

/** Row shape returned by listPublicVenueSummaries (public display fields only). */
export interface PublicVenueSummaryRow {
  slug: string;
  name: string;
  locality: string | null;
  city: string | null;
  state: string | null;
  sports: string[] | null;
  starting_price_paise: number | null;
  published_at: string | null;
  created_at: string | null;
  site_pages: PublicVenue['site_pages'];
}

const LEGACY_PUBLIC_COLUMNS =
  'id, slug, name, status, tagline, about, locality, city, state, address, google_maps_url, lat, lng, rating, review_count, starting_price_paise, cover_image, gallery_images, public_phone, public_email, amenities, whatsapp_greeting, sports, cancellation_hours, refund_percentage, rain_policy, timezone, verified, featured, theme_color, logo_url, logo_light_url, logo_dark_url, favicon_url, social_links, seo_title, seo_description, pincode, landmark, google_place_id, directions_url, parking_instructions, payment_policy, advance_percent, reschedule_hours, promotional_banner, site_pages, published_at, created_at';

const PUBLIC_COLUMNS = `${LEGACY_PUBLIC_COLUMNS}, gallery_urls, panorama_360_url, google_maps_embed_url, google_maps_directions_url`;

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42703' || /column .* does not exist/i.test(error.message || '');
}

async function fetchPublicVenueDirect(
  slug: string,
  supabase: SupabaseClient
): Promise<VenueWithProgram | null> {
  let { data: publicVenue, error: publicErr } = await supabase
    .from('public_venues')
    .select(PUBLIC_COLUMNS)
    .eq('slug', slug)
    .maybeSingle();

  if (isMissingColumnError(publicErr)) {
    const fallback = await supabase
      .from('public_venues')
      .select(LEGACY_PUBLIC_COLUMNS)
      .eq('slug', slug)
      .maybeSingle();
    publicVenue = fallback.data as any;
    publicErr = fallback.error;
  }

  if (!publicVenue) return null;
  const venue = publicVenue as unknown as PublicVenue;
  return { ...(await loadProgram(venue, supabase)), preview: false };
}

const getCachedPublicVenueBySlug = unstable_cache(
  async (slug: string): Promise<VenueWithProgram | null> => {
    const supabase = supabaseServerClient();
    return fetchPublicVenueDirect(slug, supabase);
  },
  ['public-venue-by-slug'],
  { revalidate: 60, tags: ['public-venues'] }
);

/**
 * Public venue fetch. Uses the safe `public_venues` view (no internal notes,
 * owner ids or membership data) cached briefly via `unstable_cache` so subdomain
 * hits avoid repeated sequential Postgres queries. Members may additionally
 * preview their own non-public venue via session-scoped RLS; everyone else gets
 * null -> 404.
 */
export const getPublicVenueBySlug = cache(async function getPublicVenueBySlug(
  slug: string
): Promise<VenueWithProgram | null> {
  try {
    const cachedPublic = await getCachedPublicVenueBySlug(slug);
    if (cachedPublic) return cachedPublic;
  } catch {
    // Fall back to request-scoped client outside Next incremental cache (e.g. unit tests).
  }

  const supabase = await supabaseServerReadClient();
  const publicFallback = await fetchPublicVenueDirect(slug, supabase);
  if (publicFallback) return publicFallback;

  // RLS only returns this row to a member/admin of the venue.
  const privateRes = await supabase
    .from('venues')
    .select(PUBLIC_COLUMNS)
    .eq('slug', slug)
    .maybeSingle();
  let privateVenue = privateRes.data;
  if (isMissingColumnError(privateRes.error)) {
    const fallback = await supabase
      .from('venues')
      .select(LEGACY_PUBLIC_COLUMNS)
      .eq('slug', slug)
      .maybeSingle();
    privateVenue = fallback.data as any;
  }
  if (!privateVenue) return null;

  return { ...(await loadProgram(privateVenue as unknown as PublicVenue, supabase)), preview: true };
});

export interface VenueListFilters {
  city?: string;
  sport?: string;
  q?: string;
  maxPrice?: number;
  minPrice?: number;
  minRating?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest';
  limit?: number;
  cursor?: string;
}

export async function listPublicVenues(filter?: VenueListFilters): Promise<PublicVenue[]> {
  const supabase = await supabaseServerReadClient();
  const buildQuery = (columns: string) => {
    let q = supabase.from('public_venues').select(columns);
    if (filter?.city) q = q.eq('city', filter.city);
    if (filter?.sport) q = q.contains('sports', [filter.sport]);
    if (filter?.maxPrice) q = q.lte('starting_price_paise', filter.maxPrice);
    if (filter?.minPrice) q = q.gte('starting_price_paise', filter.minPrice);
    if (filter?.minRating) q = q.gte('rating', filter.minRating);
    if (filter?.q) q = q.or(`name.ilike.%${filter.q}%,locality.ilike.%${filter.q}%`);

    switch (filter?.sort) {
      case 'price_asc':
        q = q.order('starting_price_paise', { ascending: true });
        break;
      case 'price_desc':
        q = q.order('starting_price_paise', { ascending: false });
        break;
      case 'rating_desc':
        q = q.order('rating', { ascending: false });
        break;
      case 'newest':
        q = q.order('created_at', { ascending: false });
        break;
      default:
        q = q.order('featured', { ascending: false }).order('review_count', { ascending: false }).order('rating', { ascending: false });
    }
    return q.limit(filter?.limit ?? 48);
  };

  const primaryList = await buildQuery(PUBLIC_COLUMNS);
  let data = primaryList.data;
  if (isMissingColumnError(primaryList.error)) {
    const fallback = await buildQuery(LEGACY_PUBLIC_COLUMNS);
    data = fallback.data;
  }
  return (data as unknown as PublicVenue[]) || [];
}

export async function getCitiesWithVenues(): Promise<string[]> {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.from('public_venues').select('city');
  return Array.from(new Set(((data as { city: string }[] | null) || []).map((r) => r.city))).sort();
}

/**
 * Minimal public listing for SEO surfaces (sitemap, llms.txt, feed). Reads the
 * safe public_venues view (approved, subscription-entitled, active owner) and
 * returns only public display fields: slug, name, location, sports, starting
 * price and page enablement. No PII, no owner or membership data.
 * The view exposes no updated_at, so callers use published_at / created_at.
 */
export async function listPublicVenueSummaries(limit = 1_000): Promise<PublicVenueSummaryRow[]> {
  const supabase = await supabaseServerReadClient();
  const { data, error } = await supabase
    .from('public_venues')
    .select(
      'slug, name, locality, city, state, sports, starting_price_paise, published_at, created_at, site_pages'
    )
    .order('slug', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`public venue summary query failed: ${error.message}`);
  return (data as unknown as PublicVenueSummaryRow[]) || [];
}

export async function loadProgram(venue: PublicVenue, supabase: SupabaseClient): Promise<VenueWithProgram> {
  const [courts, hours, rules, reviews, brandingRow] = await Promise.all([
    supabase.from('courts').select('*').eq('venue_id', venue.id).eq('is_active', true).order('name'),
    supabase.from('operating_hours').select('*').eq('venue_id', venue.id).order('weekday'),
    supabase.from('price_rules').select('*').eq('venue_id', venue.id).eq('is_active', true).order('priority', { ascending: false }),
    supabase.from('reviews').select('id, venue_id, customer_name, rating, comment, sport_slug, verified_booking, owner_reply, is_public, created_at').eq('venue_id', venue.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('public_venue_branding').select('config, version, published_at').eq('venue_id', venue.id).maybeSingle(),
  ]);
  return {
    venue,
    courts: (courts.data as unknown as Court[]) || [],
    hours: (hours.data as unknown as OperatingHours[]) || [],
    price_rules: (rules.data as unknown as PriceRule[]) || [],
    reviews: (reviews.data as unknown as ReviewRow[]) || [],
    branding: (brandingRow.data as any)?.config || null,
  };
}

export function todayInVenueTz(tzOffsetMinutes = 330): string {
  const now = new Date(Date.now() + tzOffsetMinutes * 60_000);
  return now.toISOString().slice(0, 10);
}
