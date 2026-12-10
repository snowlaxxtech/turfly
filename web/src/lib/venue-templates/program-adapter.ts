import type { VenueWithProgram } from '@/lib/supabase/queries';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site';
import {
  VENUE_SITE_PAGE_LABELS,
  buildVenuePageNav,
  normalizeEnabledSitePages,
  venuePageHref,
} from '@/lib/venue-site/pages';
import {
  resolveArchetypeFromBranding,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';
import {
  buildDefaultTemplateNavPages,
  type VenueTemplateData,
} from '@/components/venue-templates/shared/TemplateChrome';

export function buildVenueTemplateData(input: {
  program: VenueWithProgram;
  venueUrl: string;
  archetypeId: VenueArchetypeId;
  baseHref?: string;
  bookingSlot?: React.ReactNode;
}): VenueTemplateData {
  const { program, venueUrl, archetypeId, baseHref = '', bookingSlot } = input;
  const venue = program.venue;
  const siteConfig = resolveSiteConfigFromBranding(program.branding, {
    about: venue.about,
    seoTitle: venue.seo_title,
    seoDescription: venue.seo_description,
  });
  const parsedBranding = resolveArchetypeFromBranding(program.branding);
  const weekendRule = program.price_rules.find((r) => r.rule_type === 'weekend' && r.is_active);
  const startPaise = venue.starting_price_paise || 80000;
  const enabledPages = normalizeEnabledSitePages(venue.site_pages?.enabled);
  const coreDefaultPages = ['about', 'courts', 'pricing', 'gallery', 'location', 'contact'] as const;
  const effectivePages = enabledPages.length > 0 ? enabledPages : [...coreDefaultPages];
  const ownerNavPages = buildVenuePageNav(effectivePages, baseHref);
  const navPages =
    ownerNavPages.length > 0
      ? [
          { id: 'home', label: 'Home', href: baseHref.replace(/\/+$/, '') || '/' },
          ...ownerNavPages.map((p) => ({ id: p.id, label: VENUE_SITE_PAGE_LABELS[p.id], href: venuePageHref(baseHref, p.id) })),
        ]
      : buildDefaultTemplateNavPages(baseHref);

  const mergedGallery = (() => {
    const list: string[] = [];
    const hasVenueGallery =
      (Array.isArray(venue.gallery_urls) && venue.gallery_urls.length > 0) ||
      (Array.isArray(venue.gallery_images) && venue.gallery_images.length > 0);
    const sources = hasVenueGallery
      ? [
          ...(Array.isArray(venue.gallery_urls) ? venue.gallery_urls : []),
          ...(Array.isArray(venue.gallery_images) ? venue.gallery_images : []),
        ]
      : siteConfig.media.gallery;
    for (const item of sources) {
      if (typeof item === 'string' && item.trim() && !list.includes(item.trim())) {
        list.push(item.trim());
      }
    }
    return list;
  })();

  const todayHour =
    program.hours.find((h) => !h.is_closed) ?? program.hours[0] ?? null;

  return {
    id: venue.id,
    slug: venue.slug,
    name: venue.name,
    tagline: venue.tagline,
    description: siteConfig.content.about || venue.about || null,
    locality: venue.locality || '',
    city: venue.city || '',
    address: venue.address || '',
    googleMapsUrl: venue.google_maps_url || null,
    googleMapsEmbedUrl: venue.google_maps_embed_url || null,
    googleMapsDirectionsUrl:
      venue.google_maps_directions_url || venue.directions_url || venue.google_maps_url || null,
    panorama360Url: venue.panorama_360_url || null,
    lat: typeof venue.lat === 'number' && Number.isFinite(venue.lat) ? venue.lat : null,
    lng: typeof venue.lng === 'number' && Number.isFinite(venue.lng) ? venue.lng : null,
    rating: Number(venue.rating || 0),
    reviewCount: Number(venue.review_count || 0),
    parkingInstructions: venue.parking_instructions || null,
    cancellationHours: typeof venue.cancellation_hours === 'number' ? venue.cancellation_hours : 4,
    refundPercentage: typeof venue.refund_percentage === 'number' ? venue.refund_percentage : 100,
    rainPolicy: venue.rain_policy || null,
    openTime: todayHour?.open_time || '06:00',
    closeTime: todayHour?.close_time || '23:00',
    operatingHours: program.hours.map((h) => ({
      weekday: h.weekday,
      openTime: h.open_time,
      closeTime: h.close_time,
      isClosed: Boolean(h.is_closed),
    })),
    publicPhone: venue.public_phone || null,
    publicEmail: venue.public_email || null,
    logoUrl: venue.logo_url || venue.logo_light_url || siteConfig.media.logoUrl || null,
    coverImage: venue.cover_image || siteConfig.media.heroImageUrl || mergedGallery[0] || null,
    galleryImages: mergedGallery,
    sports: venue.sports || [],
    facilities:
      siteConfig.content.facilities.length > 0
        ? siteConfig.content.facilities
        : (venue.amenities || []).filter((a) => a.available).map((a) => a.label),
    startingPriceRupees: Math.round(startPaise / 100),
    weekendPriceRupees: weekendRule ? Math.round(weekendRule.price_per_hour_paise / 100) : undefined,
    courts: program.courts.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || undefined,
      sports: c.supported_sports || [],
      durationMinutes: c.default_duration_minutes || 60,
    })),
    isVerified: venue.verified === true,
    offers: siteConfig.content.offers,
    reviews: program.reviews.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      rating: r.rating,
      comment: r.comment,
    })),
    faq: siteConfig.content.faq,
    proSpecs: parsedBranding.proSpecs,
    preview: Boolean(program.preview),
    templateId: archetypeId,
    accentColor: parsedBranding.accentColor || siteConfig.accent || venue.theme_color || null,
    venueUrl,
    baseHref,
    navPages,
    bookingSlot,
  };
}
