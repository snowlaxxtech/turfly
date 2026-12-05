import { notFound } from 'next/navigation';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { getRequestHostContext } from '@/lib/host';
import { listVenueSiteVersions } from '@/lib/venue-site/publish';
import { enforceRequiredSiteSections, resolveSiteConfigFromBranding } from '@/lib/venue-site';
import { SiteStudio } from '@/components/owner/site-studio/SiteStudio';

export const metadata = {
  title: 'Site Studio',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

export default async function VenueSiteStudioPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/website/studio`);

  const supabase = await supabaseServerReadClient();
  const [venueRes, courtsRes, versions] = await Promise.all([
    supabase
      .from('venues')
      .select(
        'id, slug, name, locality, city, sports, starting_price_paise, rating, review_count, about, tagline, logo_url, cover_image, gallery_images, seo_title, seo_description',
      )
      .eq('id', venueId)
      .maybeSingle(),
    supabase
      .from('courts')
      .select('id, name, supported_sports, default_duration_minutes')
      .eq('venue_id', venueId)
      .eq('is_active', true)
      .order('name'),
    listVenueSiteVersions(venueId, supabase).catch(() => []),
  ]);

  const venue = venueRes.data;
  if (!venue?.slug) notFound();

  const draft = versions.find((version) => version.status === 'draft') ?? null;
  const published = versions.find((version) => version.status === 'published') ?? null;
  const raw = draft?.rawConfig ?? published?.rawConfig ?? null;
  const initialConfig = enforceRequiredSiteSections(
    resolveSiteConfigFromBranding(raw, {
      about: venue.about,
      seoTitle: venue.seo_title,
      seoDescription: venue.seo_description,
    }),
  );

  const hostContext = await getRequestHostContext();
  const publicHref = hostContext.isMainHost ? `/t/${venue.slug}` : hostContext.baseUrl;
  const courts = (courtsRes.data || []).map((court) => ({
    id: String(court.id),
    name: String(court.name),
    supportedSports: (court.supported_sports as string[] | null) || [],
    defaultDurationMinutes: Number(court.default_duration_minutes || 60),
  }));

  return (
    <SiteStudio
      venueId={venueId}
      slug={venue.slug}
      venueName={venue.name}
      locality={venue.locality || ''}
      city={venue.city || ''}
      sports={(venue.sports as string[] | null) || []}
      startingPricePaise={Number(venue.starting_price_paise || 0)}
      rating={Number(venue.rating || 0)}
      reviewCount={Number(venue.review_count || 0)}
      logoUrl={venue.logo_url || null}
      heroImage={venue.cover_image || null}
      gallery={(venue.gallery_images as string[] | null) || []}
      tagline={venue.tagline || null}
      about={venue.about || null}
      courts={courts}
      initialConfig={initialConfig}
      draftVersionId={draft?.id ?? null}
      draftVersion={draft?.version ?? null}
      publishedVersion={published?.version ?? null}
      publicHref={publicHref}
      previewHref={`/owner/venues/${venueId}/website/preview`}
    />
  );
}
