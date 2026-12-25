import { notFound } from 'next/navigation';
import { getGuardContext } from '@/lib/auth/guards';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { getRequestHostContext } from '@/lib/host';
import { parseVenueBranding } from '@/lib/venue-theme';
import { buildVenueJsonLd, venueCanonicalUrl } from '@/lib/seo';
import { isSearchIndexingEnabled } from '@/lib/security/indexing';
import { paymentProvider } from '@/lib/payments/adapter';
import {
  isSiteIndexingReady,
  resolveSiteConfigFromBranding,
} from '@/lib/venue-site';
import {
  normalizeEnabledSitePages,
  resolveActiveBanner,
} from '@/lib/venue-site/pages';
import VenueSiteRenderer from '@/components/venue-site/VenueSiteRenderer';
import VenueTemplateRenderer from '@/components/venue-templates/VenueTemplateRenderer';
import BookingWidget from '@/components/venue/BookingWidgetLoader';
import { resolveArchetypeFromBranding } from '@/lib/venue-templates/archetypes';
import { buildVenueTemplateData } from '@/lib/venue-templates/program-adapter';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [venue, context] = await Promise.all([
    getPublicVenueBySlug(slug).catch(() => null),
    getRequestHostContext(),
  ]);
  if (!venue) return { title: 'Venue not found', robots: { index: false, follow: false } };

  const brand = parseVenueBranding(venue.branding);
  const config = resolveSiteConfigFromBranding(venue.branding, {
    about: venue.venue.about,
    seoTitle: venue.venue.seo_title,
    seoDescription: venue.venue.seo_description,
  });
  const rawLoc = (venue.venue.locality || '').trim();
  const rawCity = (venue.venue.city || '').trim();
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const samePlace =
    Boolean(rawLoc && rawCity) &&
    (norm(rawLoc) === norm(rawCity) ||
      norm(rawLoc).includes(norm(rawCity)) ||
      norm(rawCity).includes(norm(rawLoc)) ||
      norm(rawLoc).slice(0, 5) === norm(rawCity).slice(0, 5));
  const area = samePlace ? rawLoc : [rawLoc, rawCity].filter(Boolean).join(', ');
  const sportList = (venue.venue.sports || [])
    .slice(0, 3)
    .map((s) => s.replace(/-/g, ' '))
    .join(', ');
  const startRupees = Math.max(1, Math.round((venue.venue.starting_price_paise || 0) / 100));
  const customTitle =
    config.content.seoTitle || brand.seo.title || venue.venue.seo_title || '';
  const buildShortVenueTitle = () => {
    const suffix = ' | BookTurfly';
    const full = `${venue.venue.name}${rawLoc || rawCity ? ` ${rawLoc || rawCity}` : ''} – Slot Booking${suffix}`;
    if (full.length <= 60) return full;
    const compact = `${venue.venue.name} – Online Slot Booking${suffix}`;
    if (compact.length <= 60) return compact;
    return `${venue.venue.name.slice(0, 44).trim()} – Book${suffix}`;
  };
  const title = customTitle ? customTitle : buildShortVenueTitle();
  const description =
    config.content.seoDescription ||
    brand.seo.description ||
    venue.venue.seo_description ||
    venue.venue.tagline ||
    `Book ${sportList || 'sports turf'} slots at ${venue.venue.name}${area ? ` in ${area}` : ''}${startRupees > 1 ? ` starting ₹${startRupees}/hr` : ''}. Direct UPI or Pay at Venue with instant confirmation.`;
  const canonical = venueCanonicalUrl(context, slug);
  const heroOgCandidate =
    venue.venue.cover_image ||
    venue.venue.gallery_urls?.[0] ||
    venue.venue.gallery_images?.[0] ||
    brand.heroImage ||
    null;
  const ogImageUrl =
    heroOgCandidate && /^https?:\/\//i.test(heroOgCandidate)
      ? heroOgCandidate
      : `${context.appUrl}/t/${slug}/opengraph-image`;
  const indexingReady = isSiteIndexingReady(config);
  const isVerified = venue.venue.verified === true;
  const faviconUrl =
    venue.venue.favicon_url && /^https?:\/\//i.test(venue.venue.favicon_url)
      ? venue.venue.favicon_url
      : undefined;
  const robots = !isSearchIndexingEnabled() || venue.preview || !isVerified
    ? { index: false, follow: false, nocache: true }
    : indexingReady
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large' as const,
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        }
      : { index: false, follow: true };

  return {
    title: customTitle ? title : { absolute: title },
    description,
    keywords: [...(venue.venue.sports || []), venue.venue.city, venue.venue.locality, 'turf booking'].filter(Boolean),
    alternates: venue.preview ? undefined : { canonical },
    robots,
    icons: faviconUrl ? { icon: faviconUrl } : undefined,
    manifest: `/t/${slug}/manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      title: venue.venue.name,
      statusBarStyle: 'default' as const,
    },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      siteName: venue.venue.name,
      title,
      description,
      url: canonical,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${venue.venue.name} - Online slot booking on BookTurfly`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function VenuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const venueProgram = await getPublicVenueBySlug(slug).catch(() => null);
  if (!venueProgram) notFound();

  const { venue: v, preview, branding } = venueProgram;
  const legacyBrand = parseVenueBranding(branding);
  const config = resolveSiteConfigFromBranding(branding, {
    about: v.about,
    seoTitle: v.seo_title,
    seoDescription: v.seo_description,
  });
  const context = await getRequestHostContext();
  const canonical = venueCanonicalUrl(context, slug);
  const policiesHref = context.isMainHost ? `/t/${v.slug}/policies` : '/policies';
  const jsonLdBranding = {
    ...legacyBrand,
    accent: config.accent,
    logoUrl: config.media.logoUrl,
    heroImage: config.media.heroImageUrl,
    gallery: config.media.gallery,
    seo: {
      title: config.content.seoTitle ?? legacyBrand.seo.title,
      description: config.content.seoDescription ?? legacyBrand.seo.description,
    },
    social: config.social,
  };
  const venueJsonLd = buildVenueJsonLd(venueProgram, jsonLdBranding, canonical);
  const ctx = await getGuardContext();
  const onlineEnabled = paymentProvider().enabledMethods().includes('upi');
  const banner = resolveActiveBanner(v.promotional_banner);
  const enabledPages = normalizeEnabledSitePages(v.site_pages?.enabled);
  const baseHref = context.isMainHost ? `/t/${v.slug}` : '';
  const { archetypeId } = resolveArchetypeFromBranding(branding);

  if (archetypeId) {
    const bookingSlot =
      venueProgram.courts.length > 0 ? (
        <BookingWidget
          slug={v.slug}
          venueName={v.name}
          onlineEnabled={onlineEnabled}
          courts={venueProgram.courts.map((court) => ({
            id: court.id,
            name: court.name,
            supported_sports: court.supported_sports,
            default_duration_minutes: court.default_duration_minutes,
          }))}
          cancellationHours={v.cancellation_hours}
          refundPercentage={v.refund_percentage}
          user={ctx.user}
        />
      ) : undefined;

    const templateData = buildVenueTemplateData({
      program: venueProgram,
      venueUrl: canonical,
      archetypeId,
      baseHref,
      bookingSlot,
    });

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(venueJsonLd).replace(/</g, '\\u003c') }}
        />
        <VenueTemplateRenderer data={templateData} />
      </>
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(venueJsonLd).replace(/</g, '\\u003c') }}
      />
      <VenueSiteRenderer
        config={config}
        program={venueProgram}
        preview={preview}
        user={ctx.user}
        onlineEnabled={onlineEnabled}
        policiesHref={policiesHref}
        banner={banner}
        enabledPages={enabledPages}
        baseHref={baseHref}
        logoUrl={v.logo_url || v.logo_light_url || v.logo_dark_url || config.media.logoUrl || null}
      />
    </>
  );
}
