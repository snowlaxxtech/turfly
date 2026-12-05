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
  const ownerNavPages = buildVenuePageNav(enabledPages, baseHref);
  const navPages =
    ownerNavPages.length > 0
      ? [
          { id: 'home', label: 'Home', href: baseHref.replace(/\/+$/, '') || '/' },
          ...ownerNavPages.map((p) => ({ id: p.id, label: VENUE_SITE_PAGE_LABELS[p.id], href: venuePageHref(baseHref, p.id) })),
        ]
      : buildDefaultTemplateNavPages(baseHref);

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
    publicPhone: venue.public_phone || null,
    logoUrl: siteConfig.media.logoUrl || venue.logo_light_url || venue.logo_url || null,
    coverImage: siteConfig.media.heroImageUrl || venue.cover_image || null,
    galleryImages: siteConfig.media.gallery.length > 0 ? siteConfig.media.gallery : venue.gallery_images || [],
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
