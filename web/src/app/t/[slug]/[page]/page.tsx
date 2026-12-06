import { notFound } from 'next/navigation';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { getRequestHostContext } from '@/lib/host';
import { venueCanonicalUrl } from '@/lib/seo';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site';
import {
  VENUE_CONTENT_PAGE_IDS,
  VENUE_SITE_PAGE_LABELS,
  buildVenueFooterNav,
  buildVenuePageNav,
  isVenueSitePageId,
  normalizeEnabledSitePages,
  venueHomeHref,
} from '@/lib/venue-site/pages';
import { VenueSiteThemeScope } from '@/components/venue-site/VenueSiteThemeScope';
import { VenueSiteHeader } from '@/components/venue-site/VenueSiteHeader';
import { VenueTemplateShell } from '@/components/venue-templates/shared/TemplateChrome';
import { VenueSubpageView } from '@/components/venue-templates/shared/VenueSubpageView';
import { resolveArchetypeFromBranding, VENUE_ARCHETYPES } from '@/lib/venue-templates/archetypes';
import { buildVenueTemplateData } from '@/lib/venue-templates/program-adapter';
import {
  VENUE_SECTION_REGISTRY,
  FooterSection,
  resolveActiveOffers,
  type VenueSectionId,
} from '@/components/venue-site/sections';
import {
  buildVenueSectionContext,
} from '@/components/venue-site/venue-section-context';
import type { VenueSitePageId } from '@/lib/domain';

export const dynamic = 'force-dynamic';

const PAGE_SECTION: Record<Exclude<VenueSitePageId, 'policies'>, VenueSectionId> = {
  about: 'about',
  facilities: 'facilities',
  courts: 'courts',
  pricing: 'pricing',
  offers: 'offers',
  gallery: 'gallery',
  location: 'location',
  faq: 'faq',
  terms: 'rules',
  privacy: 'contact',
  contact: 'contact',
};

type ContentPageId = Exclude<VenueSitePageId, 'policies'>;

function contentPageId(value: string): ContentPageId | null {
  return isVenueSitePageId(value) &&
    (VENUE_CONTENT_PAGE_IDS as readonly string[]).includes(value) &&
    value !== 'policies'
    ? value
    : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}) {
  const { slug, page } = await params;
  const pageId = contentPageId(page);
  if (!pageId) return { title: 'Page not found', robots: { index: false, follow: false } };

  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program) return { title: 'Venue not found', robots: { index: false, follow: false } };

  const enabledPages = normalizeEnabledSitePages(program.venue.site_pages?.enabled);
  const { archetypeId } = resolveArchetypeFromBranding(program.branding);
  const coreDefaultPages: VenueSitePageId[] = ['about', 'courts', 'pricing', 'gallery', 'location', 'contact'];
  const effectiveEnabledPages =
    enabledPages.length > 0 ? enabledPages : archetypeId ? coreDefaultPages : [];
  if (!effectiveEnabledPages.includes(pageId)) {
    return { title: 'Page not found', robots: { index: false, follow: false } };
  }

  const config = resolveSiteConfigFromBranding(program.branding, {
    about: program.venue.about,
    seoTitle: program.venue.seo_title,
    seoDescription: program.venue.seo_description,
  });
  const context = await getRequestHostContext();
  const base = venueCanonicalUrl(context, slug);
  const label = VENUE_SITE_PAGE_LABELS[pageId];
  const description =
    config.content.seoDescription ||
    program.venue.seo_description ||
    config.content.about?.slice(0, 160) ||
    program.venue.about?.slice(0, 160) ||
    `${label} for ${program.venue.name} in ${program.venue.city}.`;
  const faviconUrl =
    program.venue.favicon_url && /^https?:\/\//i.test(program.venue.favicon_url)
      ? program.venue.favicon_url
      : undefined;

  return {
    title: `${label} | ${program.venue.name}`,
    description,
    icons: faviconUrl ? { icon: faviconUrl } : undefined,
    alternates: {
      canonical: context.isMainHost ? `${base}/${pageId}` : `${context.baseUrl}/${pageId}`,
    },
    robots: program.preview || program.venue.verified !== true ? { index: false, follow: false, nocache: true } : undefined,
    openGraph: {
      title: `${label} | ${program.venue.name}`,
      description,
      url: context.isMainHost ? `${base}/${pageId}` : `${context.baseUrl}/${pageId}`,
    },
  };
}

export default async function VenueContentPage({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}) {
  const { slug, page } = await params;
  const pageId = contentPageId(page);
  if (!pageId) notFound();

  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program) notFound();

  const rawEnabledPages = normalizeEnabledSitePages(program.venue.site_pages?.enabled);
  const { archetypeId } = resolveArchetypeFromBranding(program.branding);
  const coreDefaultPages: VenueSitePageId[] = ['about', 'courts', 'pricing', 'gallery', 'location', 'contact'];
  const enabledPages =
    rawEnabledPages.length > 0 ? rawEnabledPages : archetypeId ? coreDefaultPages : [];
  if (!enabledPages.includes(pageId)) notFound();

  const venue = program.venue;
  const preview = Boolean(program.preview);
  const config = resolveSiteConfigFromBranding(program.branding, {
    about: venue.about,
    seoTitle: venue.seo_title,
    seoDescription: venue.seo_description,
  });
  const context = await getRequestHostContext();
  const baseHref = context.isMainHost ? `/t/${venue.slug}` : '';
  const homeHref = venueHomeHref(baseHref);
  const bookHref = `${homeHref === '/' ? '' : homeHref}#book`;
  const policiesHref = context.isMainHost ? `/t/${venue.slug}/policies` : '/policies';
  const pages = buildVenuePageNav(enabledPages, baseHref);
  const footerPages = buildVenueFooterNav(enabledPages, baseHref);
  const siteContext = buildVenueSectionContext({
    config,
    program,
    preview,
    onlineEnabled: false,
    user: null,
    policiesHref,
    bookHref,
    contactHref: `${homeHref === '/' ? '' : homeHref}#contact`,
    pages: footerPages,
    logoUrl: venue.logo_light_url || venue.logo_url || venue.logo_dark_url || null,
  });
  const Section = VENUE_SECTION_REGISTRY[PAGE_SECTION[pageId]];
  const canBook = !preview && siteContext.courts.length > 0 && siteContext.enabledSections.includes('live-availability');
  const hasContent =
    pageId === 'offers'
      ? resolveActiveOffers(siteContext.content.offers).length > 0
      : pageId === 'faq'
        ? siteContext.content.faq.length > 0
        : true;

  const mainBody =
    pageId === 'terms' ? (
      <section className="container-wide py-12 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Terms and conditions
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          Booking &amp; Ground Terms for {venue.name}
        </h1>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold text-foreground">1. Booking Contract</h2>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              {venue.name} in {venue.locality}, {venue.city} is the operator for all slot bookings on this website. A confirmed booking reserves the selected court for the stated date and time.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold text-foreground">2. Cancellation &amp; Rescheduling</h2>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              Cancellations are accepted up to {venue.cancellation_hours ?? 4} hours before the slot for a {venue.refund_percentage ?? 100}% refund. Rescheduling is available up to {venue.reschedule_hours ?? 4} hours before start time.
            </p>
          </div>
        </div>
        {Section ? <Section {...siteContext} /> : null}
      </section>
    ) : pageId === 'privacy' ? (
      <section className="container-wide py-12 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Privacy information
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          How {venue.name} Handles Booking Details
        </h1>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold text-foreground">What Is Collected</h2>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              When you book a slot, your name, mobile number and booking reference are recorded so {venue.name} can confirm your court, verify check-in and contact you if weather or schedule changes affect your game.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold text-foreground">Private Booking Passes</h2>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              Public availability calendars never expose player names or phone numbers. Your shareable booking pass uses an unguessable token and does not display your personal phone number or email.
            </p>
          </div>
        </div>
        {Section ? <Section {...siteContext} /> : null}
      </section>
    ) : Section && hasContent ? (
      <Section {...siteContext} />
    ) : (
      <section className="container-wide py-16">
        <h1 className="font-display text-4xl font-semibold tracking-[-0.045em] text-foreground">
          {VENUE_SITE_PAGE_LABELS[pageId]}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          This page is enabled, but the venue has not added content for it yet. Check back later
          or contact the venue.
        </p>
      </section>
    );

  if (archetypeId) {
    const templateData = buildVenueTemplateData({
      program,
      venueUrl: venueCanonicalUrl(context, slug),
      archetypeId,
      baseHref,
    });
    const archetype = VENUE_ARCHETYPES[archetypeId];
    return (
      <VenueTemplateShell data={templateData} archetype={archetype} activePageId={pageId}>
        <main className="flex-1">
          <VenueSubpageView pageId={pageId} data={templateData} archetype={archetype} />
        </main>
      </VenueTemplateShell>
    );
  }

  return (
    <VenueSiteThemeScope config={config} scopeId={venue.id} className="flex min-h-screen flex-col">
      <VenueSiteHeader
        venueName={venue.name}
        logoUrl={siteContext.media.logoUrl}
        preview={preview}
        canBook={canBook}
        baseHref={baseHref}
        pages={pages}
        bookHref={bookHref}
        contactHref={`${homeHref === '/' ? '' : homeHref}#contact`}
        showShare={false}
      />
      <main className="flex-1">{mainBody}</main>
      <FooterSection {...siteContext} />
    </VenueSiteThemeScope>
  );
}
