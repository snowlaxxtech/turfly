'use client';

import { TemplateHero } from '@/components/venue-site/layouts';
import { VenueSiteThemeScope } from '@/components/venue-site/VenueSiteThemeScope';
import type { VenueSectionContext } from '@/components/venue-site/section-props';
import { VenueTemplateRenderer } from '@/components/venue-templates/VenueTemplateRenderer';
import type { VenueTemplateData } from '@/components/venue-templates/shared/TemplateChrome';
import { isVenueArchetypeId } from '@/lib/venue-templates/archetypes';
import type { SiteConfig } from '@/lib/venue-site';

export interface StudioPreviewVenue {
  venueId: string;
  slug: string;
  venueName: string;
  locality: string;
  city: string;
  sports: string[];
  startingPricePaise: number;
  rating: number;
  reviewCount: number;
  logoUrl: string | null;
  heroImage: string | null;
  gallery: string[];
  tagline: string | null;
  about: string | null;
}

export interface StudioPreviewCourt {
  id: string;
  name: string;
  supportedSports: string[];
  defaultDurationMinutes: number;
}

export function StudioPreview({
  config,
  venue,
  courts,
}: {
  config: SiteConfig;
  venue: StudioPreviewVenue;
  courts: StudioPreviewCourt[];
}) {
  if (isVenueArchetypeId(config.archetypeId)) {
    const templateData: VenueTemplateData = {
      id: venue.venueId,
      slug: venue.slug,
      name: venue.venueName,
      tagline: venue.tagline,
      description: config.content.about || venue.about || null,
      locality: venue.locality,
      city: venue.city,
      galleryImages: config.media.gallery.length > 0 ? config.media.gallery : venue.gallery,
      coverImage: config.media.heroImageUrl || venue.heroImage,
      logoUrl: config.media.logoUrl || venue.logoUrl,
      sports: venue.sports,
      facilities: config.content.facilities,
      startingPriceRupees: Math.round((venue.startingPricePaise || 80000) / 100),
      courts: courts.map((c) => ({
        id: c.id,
        name: c.name,
        sports: c.supportedSports,
        durationMinutes: c.defaultDurationMinutes,
      })),
      isVerified: false,
      offers: config.content.offers,
      reviews: [],
      faq: config.content.faq,
      proSpecs: config.proSpecs,
      preview: true,
      templateId: config.archetypeId,
      accentColor: config.accent,
      venueUrl: `https://${venue.slug}.bookturfly.in`,
    };
    return (
      <div className="max-h-[620px] overflow-y-auto rounded-2xl border border-border bg-background shadow-sm">
        <VenueTemplateRenderer data={templateData} />
      </div>
    );
  }

  const enabledSections = config.sectionOrder.filter((id) => config.sectionToggles[id]);
  const context: VenueSectionContext = {
    templateId: config.templateId,
    heroStyle: config.heroStyle,
    paletteId: config.palette,
    venue: {
      id: venue.venueId,
      slug: venue.slug,
      name: venue.venueName,
      tagline: venue.tagline,
      about: venue.about,
      locality: venue.locality,
      city: venue.city,
      state: '',
      address: '',
      googleMapsUrl: null,
      rating: venue.rating,
      reviewCount: venue.reviewCount,
      startingPricePaise: venue.startingPricePaise,
      coverImage: venue.heroImage,
      galleryImages: venue.gallery,
      publicPhone: null,
      publicEmail: null,
      whatsappGreeting: null,
      sports: venue.sports,
      amenities: [],
      cancellationHours: 0,
      refundPercentage: 0,
      rainPolicy: null,
      verified: false,
      timezone: 'Asia/Kolkata',
    },
    courts: courts.map((court) => ({ ...court, description: null })),
    hours: [],
    reviews: [],
    priceRules: [],
    content: config.content,
    media: config.media,
    social: config.social,
    preview: true,
    onlineEnabled: false,
    mapsUrl: null,
    policiesHref: '#',
    whatsappHref: null,
    bookHref: '#',
    enabledSections,
    user: null,
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      <VenueSiteThemeScope config={config} scopeId={`${venue.venueId}-studio`} className="min-h-0">
        <TemplateHero {...context} />
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-card px-3 py-2.5">
          {enabledSections
            .filter((id) => id !== 'hero' && id !== 'footer')
            .map((id) => (
              <span key={id} className="rounded-full border border-border bg-background px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                {id.replace(/-/g, ' ')}
              </span>
            ))}
        </div>
      </VenueSiteThemeScope>
    </div>
  );
}
