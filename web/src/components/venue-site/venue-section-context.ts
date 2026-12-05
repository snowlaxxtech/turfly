import { safeGoogleMapsUrl } from '@/lib/url-safety';
import type { SessionUser } from '@/lib/auth/guards';
import type { VenueWithProgram } from '@/lib/supabase/queries';
import { resolveSiteConfigFromBranding, type SiteConfig } from '@/lib/venue-site';
import type { VenuePageNavItem } from '@/lib/venue-site/pages';
import { safeImageUrl, type VenueSectionContext } from './section-props';

export function resolveVenueSiteConfig(program: VenueWithProgram, input: unknown): SiteConfig {
  const raw = input ?? program.branding;
  return resolveSiteConfigFromBranding(raw, {
    about: program.venue.about,
    seoTitle: program.venue.seo_title,
    seoDescription: program.venue.seo_description,
  });
}

export interface BuildVenueSectionContextInput {
  config: SiteConfig;
  program: VenueWithProgram;
  preview: boolean;
  onlineEnabled: boolean;
  user: SessionUser | null;
  policiesHref?: string;
  bookHref?: string;
  contactHref?: string;
  pages?: VenuePageNavItem[];
  logoUrl?: string | null;
}

export function buildVenueSectionContext(input: BuildVenueSectionContextInput): VenueSectionContext {
  const { config: siteConfig, program, preview, onlineEnabled, user } = input;
  const venue = program.venue;
  const mapsUrl = safeGoogleMapsUrl(venue.google_maps_url);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    (venue.whatsapp_greeting || 'Hi! I want to book a slot at {venue}.').replace('{venue}', venue.name),
  )}`;
  const logoFallback =
    input.logoUrl ?? venue.logo_light_url ?? venue.logo_url ?? venue.logo_dark_url ?? null;
  const media = {
    ...siteConfig.media,
    logoUrl: siteConfig.media.logoUrl ?? safeImageUrl(logoFallback),
  };

  return {
    templateId: siteConfig.templateId,
    heroStyle: siteConfig.heroStyle,
    paletteId: siteConfig.palette,
    venue: {
      id: venue.id,
      slug: venue.slug,
      name: venue.name,
      tagline: venue.tagline || null,
      about: venue.about || null,
      locality: venue.locality,
      city: venue.city,
      state: venue.state,
      address: venue.address,
      googleMapsUrl: mapsUrl,
      rating: Number(venue.rating ?? 0),
      reviewCount: Number(venue.review_count ?? 0),
      startingPricePaise: Number(venue.starting_price_paise ?? 0),
      coverImage: venue.cover_image || null,
      galleryImages: venue.gallery_images || [],
      publicPhone: venue.public_phone || null,
      publicEmail: venue.public_email || null,
      whatsappGreeting: venue.whatsapp_greeting || null,
      sports: venue.sports || [],
      amenities: (venue.amenities || []).map((item) => ({
        key: item.key,
        label: item.label,
        available: Boolean(item.available),
      })),
      cancellationHours: Number(venue.cancellation_hours ?? 0),
      refundPercentage: Number(venue.refund_percentage ?? 0),
      rainPolicy: venue.rain_policy || null,
      verified: Boolean(venue.verified),
      timezone: venue.timezone || 'Asia/Kolkata',
      lat: typeof venue.lat === 'number' ? venue.lat : null,
      lng: typeof venue.lng === 'number' ? venue.lng : null,
      googlePlaceId: venue.google_place_id ?? null,
      directionsUrl: venue.directions_url ?? null,
      parkingInstructions: venue.parking_instructions ?? null,
      landmark: venue.landmark ?? null,
      pincode: venue.pincode ?? null,
    },
    courts: program.courts.map((court) => ({
      id: court.id,
      name: court.name,
      description: court.description ?? null,
      supportedSports: court.supported_sports || [],
      defaultDurationMinutes: court.default_duration_minutes,
    })),
    hours: program.hours.map((hour) => ({
      weekday: hour.weekday,
      openTime: hour.open_time ?? null,
      closeTime: hour.close_time ?? null,
      isClosed: Boolean(hour.is_closed),
    })),
    reviews: program.reviews.map((review) => ({
      id: review.id,
      customerName: review.customer_name,
      rating: review.rating,
      comment: review.comment || null,
      createdAt: review.created_at,
      ownerReply: review.owner_reply ?? null,
      verifiedBooking: Boolean(review.verified_booking),
      sportSlug: review.sport_slug ?? null,
    })),
    priceRules: program.price_rules.map((rule) => ({
      id: rule.id,
      courtId: rule.court_id ?? null,
      name: rule.name,
      ruleType: rule.rule_type,
      daysOfWeek: rule.days_of_week ?? null,
      startTime: rule.start_time ?? null,
      endTime: rule.end_time ?? null,
      startDate: rule.start_date ?? null,
      endDate: rule.end_date ?? null,
      pricePerHourPaise: rule.price_per_hour_paise,
      priority: rule.priority,
      isActive: rule.is_active,
    })),
    content: siteConfig.content,
    media,
    social: siteConfig.social,
    preview,
    onlineEnabled,
    mapsUrl,
    policiesHref: input.policiesHref ?? `/t/${venue.slug}/policies`,
    whatsappHref,
    bookHref: input.bookHref ?? '#book',
    contactHref: input.contactHref ?? '#contact',
    pages: input.pages,
    enabledSections: siteConfig.sectionOrder.filter((id) => siteConfig.sectionToggles[id]),
    user: user ? { full_name: user.full_name, email: user.email, phone: user.phone } : null,
  };
}
