import type { CSSProperties } from 'react';
import VenueBookingDock from '@/components/venue/VenueBookingDock';
import { VenueSportsStrip } from '@/components/venue/VenueSportsStrip';
import type { SessionUser } from '@/lib/auth/guards';
import type { VenuePromotionalBanner, VenueSitePageId } from '@/lib/domain';
import type { VenueWithProgram } from '@/lib/supabase/queries';
import {
  buildSectionBands,
  hexToHslTriplet,
  resolveSiteTheme,
  type SiteBandId,
  type SiteSectionId,
} from '@/lib/venue-site';
import { buildVenuePageNav } from '@/lib/venue-site/pages';
import { cn } from '@/lib/utils';
import {
  VENUE_SECTION_REGISTRY,
  type VenueSectionContext,
  type VenueSectionRegistry,
} from '@/components/venue-site/sections';
import { resolveGallery } from '@/components/venue-site/section-props';
import { VenueSiteThemeScope } from '@/components/venue-site/VenueSiteThemeScope';
import { VenueSiteHeader } from '@/components/venue-site/VenueSiteHeader';
import { VenuePromoBanner } from '@/components/venue-site/VenuePromoBanner';
import {
  buildVenueSectionContext,
  resolveVenueSiteConfig,
} from '@/components/venue-site/venue-section-context';

export interface VenueSiteRendererProps {
  config?: unknown;
  program: VenueWithProgram;
  preview?: boolean;
  user?: SessionUser | null;
  favorite?: { saved: boolean } | null;
  onlineEnabled?: boolean;
  policiesHref?: string;
  sections?: VenueSectionRegistry;
  className?: string;
  banner?: VenuePromotionalBanner | null;
  enabledPages?: VenueSitePageId[];
  baseHref?: string;
  logoUrl?: string | null;
}

const BAND_CLASS: Record<SiteBandId, string> = {
  default: 'site-band site-band--default',
  booking: 'site-band site-band--booking',
  night: 'site-band site-band--night',
  story: 'site-band site-band--story',
  editorial: 'site-band site-band--editorial',
  wide: 'site-band site-band--wide',
  pop: 'site-band site-band--pop',
  quiet: 'site-band site-band--quiet',
  scoreboard: 'site-band site-band--scoreboard',
  club: 'site-band site-band--club',
};

function sectionHasPublicContent(sectionId: SiteSectionId, context: VenueSectionContext): boolean {
  switch (sectionId) {
    case 'offers':
      return context.content.offers.length > 0;
    case 'reviews':
      return context.reviews.length > 0;
    case 'faq':
      return context.content.faq.length > 0;
    case 'gallery':
      return resolveGallery(context.media, context.venue).images.length > 0;
    case 'events':
      return context.content.events.length > 0;
    case 'coaching':
      return Boolean(
        context.content.coaching &&
          (context.content.coaching.title?.trim() ||
            context.content.coaching.description?.trim() ||
            context.content.coaching.programs.length > 0),
      );
    case 'rules':
      return (
        context.content.rules.length > 0 ||
        Boolean(context.venue.rainPolicy?.trim()) ||
        context.venue.cancellationHours > 0
      );
    default:
      return true;
  }
}

export function VenueSiteRenderer({
  config,
  program,
  preview = false,
  user = null,
  onlineEnabled = false,
  policiesHref,
  sections,
  className,
  banner = null,
  enabledPages = [],
  baseHref,
  logoUrl,
}: VenueSiteRendererProps) {
  const siteConfig = resolveVenueSiteConfig(program, config);
  const registry: VenueSectionRegistry = { ...VENUE_SECTION_REGISTRY, ...(sections ?? {}) };
  const venue = program.venue;
  const theme = resolveSiteTheme(siteConfig);
  const shareStyle = {
    '--background': hexToHslTriplet(theme.colors.background),
    '--foreground': hexToHslTriplet(theme.colors.foreground),
    '--card': hexToHslTriplet(theme.colors.surface),
    '--card-foreground': hexToHslTriplet(theme.colors.surfaceForeground),
    '--popover': hexToHslTriplet(theme.colors.surface),
    '--popover-foreground': hexToHslTriplet(theme.colors.surfaceForeground),
    '--primary': hexToHslTriplet(theme.colors.primary),
    '--primary-foreground': hexToHslTriplet(theme.colors.primaryForeground),
    '--secondary': hexToHslTriplet(theme.colors.muted),
    '--secondary-foreground': hexToHslTriplet(theme.colors.foreground),
    '--muted': hexToHslTriplet(theme.colors.muted),
    '--muted-foreground': hexToHslTriplet(theme.colors.mutedForeground),
    '--accent': hexToHslTriplet(theme.accent),
    '--accent-foreground': hexToHslTriplet(theme.accentForeground),
    '--border': hexToHslTriplet(theme.colors.border),
    '--input': hexToHslTriplet(theme.colors.border),
    '--ring': hexToHslTriplet(theme.colors.primary),
    '--radius': theme.radiusStyle.medium,
    '--font-body': theme.fontPair.bodyFamily,
    '--font-display': theme.fontPair.displayFamily,
    '--font-serif': theme.fontPair.editorialFamily,
  } as CSSProperties;

  const rawContext: VenueSectionContext = buildVenueSectionContext({
    config: siteConfig,
    program,
    preview,
    onlineEnabled,
    user,
    policiesHref,
    bookHref: '#book',
    logoUrl,
  });

  const effectiveToggles = { ...siteConfig.sectionToggles };
  if (!preview) {
    for (const sectionId of Object.keys(effectiveToggles) as SiteSectionId[]) {
      if (effectiveToggles[sectionId] && !sectionHasPublicContent(sectionId, rawContext)) {
        effectiveToggles[sectionId] = false;
      }
    }
  }

  const enabledSections = rawContext.enabledSections.filter((sectionId) =>
    preview ? true : sectionHasPublicContent(sectionId, rawContext),
  );
  const visiblePages = preview
    ? enabledPages
    : enabledPages.filter((pageId) => {
        if (pageId === 'offers' || pageId === 'faq' || pageId === 'gallery') {
          return sectionHasPublicContent(pageId, rawContext);
        }
        return true;
      });
  const pages = buildVenuePageNav(visiblePages, baseHref);
  const context: VenueSectionContext = {
    ...rawContext,
    enabledSections,
    pages,
  };
  const bookingEnabled =
    !preview && enabledSections.includes('live-availability') && program.courts.length > 0;
  const bands = buildSectionBands(siteConfig.templateId, siteConfig.sectionOrder, effectiveToggles);

  const renderSection = (key: SiteSectionId) => {
    const Component = registry[key];
    return Component ? <Component key={key} {...context} /> : null;
  };

  return (
    <VenueSiteThemeScope
      config={siteConfig}
      scopeId={venue.id}
      className={cn('flex min-h-dvh flex-col overflow-x-clip', bookingEnabled ? 'pb-36 lg:pb-0' : null, className)}
    >
      {banner ? <VenuePromoBanner banner={banner} venueSlug={venue.slug} /> : null}
      <VenueSiteHeader
        venueName={venue.name}
        logoUrl={context.media.logoUrl}
        whatsappGreeting={venue.whatsapp_greeting || null}
        preview={preview}
        canBook={bookingEnabled}
        baseHref={baseHref}
        pages={pages}
        bookHref="#book"
        contactHref="#contact"
        shareStyle={shareStyle}
      />
      <main className="flex-1">
        {enabledSections.length === 0 ? (
          <section className="container-wide py-16">
            <h1 className="font-display text-4xl font-semibold tracking-[-0.045em]">{venue.name}</h1>
            <p className="mt-3 text-sm text-muted-foreground">Website sections are not configured yet.</p>
          </section>
        ) : (
          <>
            {siteConfig.sectionToggles.hero ? renderSection('hero') : null}
            {program.venue.sports?.length || program.courts.length ? (
              <VenueSportsStrip
                sports={program.venue.sports || []}
                courts={program.courts}
                bookHref="#book"
                className="container-wide py-5"
              />
            ) : null}
            {bands.map((band) => (
              <div key={`${band.band}-${band.sections[0]}`} className={BAND_CLASS[band.band]}>
                {band.sections.map((key) => renderSection(key))}
              </div>
            ))}
            {siteConfig.sectionToggles.footer ? renderSection('footer') : null}
          </>
        )}
      </main>
      {bookingEnabled ? <VenueBookingDock fromPricePaise={venue.starting_price_paise} /> : null}
    </VenueSiteThemeScope>
  );
}

export default VenueSiteRenderer;
