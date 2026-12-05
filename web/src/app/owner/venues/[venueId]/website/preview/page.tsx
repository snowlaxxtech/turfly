import { notFound } from 'next/navigation';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { paymentProvider } from '@/lib/payments/adapter';
import { getRequestHostContext } from '@/lib/host';
import {
  listVenueSiteVersions,
  toVenueSiteVersionSummary,
} from '@/lib/venue-site/publish';
import { VenueSiteRenderer } from '@/components/venue-site/VenueSiteRenderer';
import { VenueTemplateRenderer } from '@/components/venue-templates/VenueTemplateRenderer';
import { resolveArchetypeFromBranding } from '@/lib/venue-templates/archetypes';
import { buildVenueTemplateData } from '@/lib/venue-templates/program-adapter';
import { VenueSitePreviewControls } from '@/components/venue-site/VenueSitePreviewControls';
import { VenueSitePreviewFrame } from '@/components/venue-site/VenueSitePreviewFrame';

export const metadata = {
  title: 'Website preview',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

/**
 * Owner-only, noindex preview of the venue website.
 *
 * - Membership is re-checked against the route venue id before any read.
 * - The draft config is read through RLS; a non-member never reaches this code.
 * - Booking is disabled because the renderer receives `preview`.
 * - The public page keeps its own `generateMetadata` and canonical logic; this
 *   route never supplies metadata for the public surface.
 */
export default async function VenueWebsitePreviewPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  const { user } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/website/preview`);

  const supabase = await supabaseServerReadClient();
  const { data: venueRow } = await supabase
    .from('venues')
    .select('id, slug, name, status')
    .eq('id', venueId)
    .maybeSingle();

  if (!venueRow?.slug) notFound();

  const program = await getPublicVenueBySlug(String(venueRow.slug)).catch(() => null);
  if (!program) notFound();

  const versions = await listVenueSiteVersions(venueId, supabase);
  const draft = versions.find((version) => version.status === 'draft') ?? null;
  const published = versions.find((version) => version.status === 'published') ?? null;
  const siteConfig = draft?.rawConfig ?? published?.rawConfig ?? program.branding ?? {};

  const onlineEnabled = paymentProvider().enabledMethods().includes('upi');
  const hostContext = await getRequestHostContext();
  const publicHref = hostContext.isMainHost ? `/t/${program.venue.slug}` : hostContext.baseUrl;
  const policiesHref = hostContext.isMainHost ? `${publicHref}/policies` : '/policies';
  const { archetypeId } = resolveArchetypeFromBranding(siteConfig);
  const baseHref = hostContext.isMainHost ? `/t/${program.venue.slug}` : '';

  return (
    <div className="min-h-screen bg-background">
      <VenueSitePreviewControls
        venueId={venueId}
        draftVersionId={draft?.id ?? null}
        draftVersionNumber={draft?.version ?? null}
        publishedVersionNumber={published?.version ?? null}
        versions={versions.map(toVenueSiteVersionSummary)}
        publicHref={publicHref}
        websiteHref={`/owner/venues/${venueId}/website`}
      />

      <VenueSitePreviewFrame>
        {archetypeId ? (
          <VenueTemplateRenderer
            data={buildVenueTemplateData({
              program: { ...program, branding: siteConfig, preview: true },
              venueUrl: publicHref,
              archetypeId,
              baseHref,
            })}
          />
        ) : (
          <VenueSiteRenderer
            config={siteConfig}
            program={program}
            preview
            user={user}
            onlineEnabled={onlineEnabled}
            policiesHref={policiesHref}
          />
        )}
      </VenueSitePreviewFrame>

      <p className="container-wide pb-8 text-[10px] leading-5 text-muted-foreground">
        This preview is owner-only and excluded from search. Draft changes are not public until you publish them.
        Publishing requires a verified mobile number.
      </p>
    </div>
  );
}
