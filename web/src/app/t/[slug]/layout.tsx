import type { Metadata } from 'next';
import { getRequestHostContext } from '@/lib/host';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { parseVenueBranding } from '@/lib/venue-theme';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site';
import { TypewriterPreloader } from '@/components/common/TypewriterPreloader';

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getRequestHostContext();
  try {
    return { metadataBase: new URL(ctx.baseUrl) };
  } catch {
    return {};
  }
}

export default async function VenueSiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const venueProgram = await getPublicVenueBySlug(slug).catch(() => null);

  if (!venueProgram) {
    return <>{children}</>;
  }

  const { venue, branding } = venueProgram;
  const legacyBrand = parseVenueBranding(branding);
  const config = resolveSiteConfigFromBranding(branding, {
    about: venue.about,
    seoTitle: venue.seo_title,
    seoDescription: venue.seo_description,
  });

  const logoUrl =
    config.media.logoUrl ||
    legacyBrand.logoUrl ||
    venue.logo_dark_url ||
    venue.logo_url ||
    null;

  const tagline =
    venue.tagline?.trim() ||
    (venue.locality && venue.city
      ? `${venue.locality}, ${venue.city}`
      : venue.city || 'Instant court booking and live availability');

  const accentColor = config.accent || legacyBrand.accent || venue.theme_color || '#10B981';

  return (
    <>
      <TypewriterPreloader
        mode="venue"
        brandName={venue.name}
        tagline={tagline}
        logoUrl={logoUrl}
        accentColor={accentColor}
      />
      {children}
    </>
  );
}
