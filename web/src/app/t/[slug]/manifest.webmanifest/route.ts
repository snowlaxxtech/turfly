import { NextResponse } from 'next/server';
import { getRequestHostContext } from '@/lib/host';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import {
  buildVenueManifestPayload,
  createDefaultSiteConfig,
  resolveSiteConfigFromBranding,
  resolveSiteTheme,
} from '@/lib/venue-site';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [program, context] = await Promise.all([
    getPublicVenueBySlug(slug).catch(() => null),
    getRequestHostContext(),
  ]);
  const startUrl = context.isMainHost ? `/t/${slug}` : '/';
  const scope = context.isMainHost ? `/t/${slug}` : '/';

  if (!context.isMainHost && context.tenantSlug && context.tenantSlug !== slug) {
    return new NextResponse('Not found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  if (!program) {
    const theme = resolveSiteTheme(createDefaultSiteConfig('fresh-pitch'));
    return new NextResponse(
      JSON.stringify(
        buildVenueManifestPayload({
          name: 'BookTurfly',
          slug,
          description: 'Live sports venue booking on BookTurfly.',
          theme,
          startUrl,
          scope,
        }),
      ),
      {
        headers: {
          'content-type': 'application/manifest+json; charset=utf-8',
          'cache-control': 'public, max-age=300, stale-while-revalidate=600',
        },
      },
    );
  }

  const config = resolveSiteConfigFromBranding(program.branding, {
    about: program.venue.about,
    seoTitle: program.venue.seo_title,
    seoDescription: program.venue.seo_description,
  });
  const theme = resolveSiteTheme(config);
  const payload = buildVenueManifestPayload({
    name: program.venue.name,
    slug: program.venue.slug,
    description: config.content.seoDescription ?? program.venue.tagline ?? program.venue.about,
    logoUrl: config.media.logoUrl,
    theme,
    startUrl,
    scope,
  });

  return new NextResponse(JSON.stringify(payload), {
    headers: {
      'content-type': 'application/manifest+json; charset=utf-8',
      'cache-control': program.preview
        ? 'no-store'
        : 'public, max-age=300, stale-while-revalidate=600',
    },
  });
}
