import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { WebsiteForm } from '@/components/owner/OwnerForms';
import { DomainForm } from '@/components/owner/OwnerExtras';
import { BrandingAssetsForm } from '@/components/owner/website/BrandingAssetsForm';
import { VenueMediaAndTourForm } from '@/components/owner/website/VenueMediaAndTourForm';
import { PromoBannerEditor } from '@/components/owner/website/PromoBannerEditor';
import { SitePagesEditor } from '@/components/owner/website/SitePagesEditor';
import { DomainSetupList, type VenueDomainRow } from '@/components/owner/website/DomainSetupList';
import { normalizeEnabledSitePages } from '@/lib/venue-site/pages';
import { ENABLE_CUSTOM_STUDIO } from '@/config/features';
import BrandingEditor from '@/components/owner/BrandingEditor';
import { getEnv } from '@/lib/env-init';
import QRCode from 'qrcode';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { Copy, Download, ExternalLink, Lock, MessageCircle } from 'lucide-react';

export const metadata = { title: 'Website & marketing' };
export const dynamic = 'force-dynamic';

export default async function VenueWebsitePage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/website`);
  const supabase = await supabaseServerReadClient();
  const { data: branding } = await supabase
    .from('venue_branding_versions')
    .select('id, version, status, config, published_at')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false });
  const { data: domains } = await supabase
    .from('venue_domains')
    .select('id, domain, status, verification_token, verified_at, created_at')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false });
  const baseSelect =
    'id, name, slug, tagline, cover_image, gallery_images, directions_url, google_maps_url, logo_url, logo_light_url, logo_dark_url, favicon_url, promotional_banner, site_pages, theme_color, seo_title, seo_description, social_links, whatsapp_greeting, status, timezone';
  const primaryVenueRes = await supabase
    .from('venues')
    .select(`${baseSelect}, gallery_urls, panorama_360_url, google_maps_embed_url, google_maps_directions_url`)
    .eq('id', venueId)
    .maybeSingle();
  let venue = primaryVenueRes.data;
  if (
    primaryVenueRes.error &&
    (primaryVenueRes.error.code === '42703' || /column .* does not exist/i.test(primaryVenueRes.error.message || ''))
  ) {
    const fallback = await supabase.from('venues').select(baseSelect).eq('id', venueId).maybeSingle();
    venue = fallback.data as any;
  }
  if (!venue) return <p className="text-sm text-muted-foreground">Venue not found.</p>;

  const { env } = getEnv();
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let rootDomain = env.ROOT_DOMAIN || '';
  if (!rootDomain) {
    try {
      const host = new URL(base).hostname.toLowerCase().replace(/^www\./, '');
      if (host && host !== 'localhost' && !host.endsWith('.localhost')) rootDomain = host;
    } catch {
      // ignore
    }
  }
  const publicUrl = rootDomain
    ? `https://${(venue as any).slug}.${rootDomain}`
    : `${base}/t/${(venue as any).slug}`;
  const qr = await QRCode.toDataURL(publicUrl, { width: 512, margin: 2, color: { dark: '#0B241A', light: '#FFFFFF' } });
  const waText = encodeURIComponent(((venue as any).whatsapp_greeting || 'Book a slot at {venue}').replace('{venue}', (venue as any).name) + ' ' + publicUrl);
  const domainRows = ((domains as VenueDomainRow[] | null) || []);
  const cnameTarget =
    process.env.CUSTOM_DOMAIN_CNAME_TARGET ||
    (env.ROOT_DOMAIN ? `cname.${env.ROOT_DOMAIN}` : 'cname.<ROOT_DOMAIN>');
  const enabledPages = normalizeEnabledSitePages((venue as any).site_pages?.enabled);
  const banner = (venue as any).promotional_banner || null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Website &amp; marketing</h2>
        <p className="mt-1 text-xs text-muted-foreground">Controlled configuration only  -  no arbitrary HTML/CSS injection.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <BrandingEditor
            venueId={venueId}
            slug={(venue as any).slug}
            venue={venue}
            draft={((branding as any[]) || []).find((b) => b.status === 'draft') || null}
            published={((branding as any[]) || []).find((b) => b.status === 'published') || null}
          />

          <WebsiteForm venueId={venueId} venue={venue} />

          <VenueMediaAndTourForm
            venueId={venueId}
            coverImage={(venue as any).cover_image || null}
            galleryUrls={
              Array.isArray((venue as any).gallery_urls) && (venue as any).gallery_urls.length > 0
                ? (venue as any).gallery_urls
                : Array.isArray((venue as any).gallery_images)
                  ? (venue as any).gallery_images
                  : []
            }
            panorama360Url={(venue as any).panorama_360_url || null}
            googleMapsEmbedUrl={(venue as any).google_maps_embed_url || null}
            googleMapsDirectionsUrl={
              (venue as any).google_maps_directions_url ||
              (venue as any).directions_url ||
              (venue as any).google_maps_url ||
              null
            }
          />

          <BrandingAssetsForm
            venueId={venueId}
            logoUrl={(venue as any).logo_url || null}
            logoLightUrl={(venue as any).logo_light_url || null}
            logoDarkUrl={(venue as any).logo_dark_url || null}
            faviconUrl={(venue as any).favicon_url || null}
          />

          {ENABLE_CUSTOM_STUDIO ? (
            <>
              <PromoBannerEditor
                venueId={venueId}
                venueName={(venue as any).name}
                banner={banner}
              />

              <SitePagesEditor venueId={venueId} enabled={enabledPages} />
            </>
          ) : null}

          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-display text-sm font-bold text-foreground">Custom domain</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Optional. The venue always works at the platform URL; custom domains require DNS + TLS and admin verification.
            </p>
            <DomainSetupList domains={domainRows} cnameTarget={cnameTarget} />
            <DomainForm venueId={venueId} />
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-foreground">Booking link</h2>
              <Badge variant={(venue as any).status === 'approved' ? 'default' : 'warn'}>
                {(venue as any).status === 'approved' ? 'public after entitlement' : 'staff preview only'}
              </Badge>
            </div>
            <code className="mt-2 block break-all rounded-lg bg-muted px-3 py-2 font-mono text-[11px]">{publicUrl}</code>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink href={`/t/${(venue as any).slug}`} variant="outline" size="sm"><ExternalLink /> Preview</ButtonLink>
              <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-[11px] font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                <MessageCircle className="size-3.5" /> Share on WhatsApp
              </a>
              <a href={qr} download={`turfly-${(venue as any).slug}-qr.png`} className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-[11px] font-bold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                <Download className="size-3.5" /> QR poster
              </a>
            </div>
            <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground"><Copy className="size-2.5" /> Tip: put the QR at the counter; it opens this venue directly.</p>
            {['pending_review', 'approved', 'suspended'].includes((venue as any).status) && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                <p>
                  <span className="font-semibold text-foreground">Subdomain locked:</span> once your turf is submitted or live, the subdomain address (<span className="font-mono">{(venue as any).slug}{env.ROOT_DOMAIN ? `.${env.ROOT_DOMAIN}` : ''}</span>) cannot be changed here. Contact BookTurfly Support if you need a subdomain change.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-muted-foreground">Venue QR</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Venue booking QR" className="mx-auto mt-3 w-48 rounded-xl border border-border bg-white p-2" />
          <p className="mt-3 font-display text-sm font-bold text-foreground">{(venue as any).name}</p>
          <p className="font-mono text-[10px] text-muted-foreground">/t/{(venue as any).slug}</p>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            This QR always targets the canonical booking URL. If the venue loses entitlement, the page shows an unavailable state rather than leaking data.
          </p>
          {env.ROOT_DOMAIN && <p className="mt-2 text-[10px] text-muted-foreground">Subdomain: {(venue as any).slug}.{env.ROOT_DOMAIN} (DNS/SSL required)</p>}
        </div>
      </div>
    </div>
  );
}
