import Link from 'next/link';
import { ArrowRight, Check, ExternalLink, Eye, History, LayoutTemplate, Palette, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { resolveSiteConfigFromBranding, SITE_TEMPLATES } from '@/lib/venue-site';
import { isVenueArchetypeId, VENUE_ARCHETYPES } from '@/lib/venue-templates/archetypes';
import { ACTIVE_TEMPLATE_IDS, ENABLE_CUSTOM_STUDIO } from '@/config/features';

const HIGHLIGHTS = [
  { icon: LayoutTemplate, label: 'Eight structural venue archetypes across distinct UI styles' },
  { icon: Palette, label: 'Palette, accent, mode, font pair, corner style and hero style' },
  { icon: ShieldCheck, label: 'Section toggles and order, with booking and contact always on' },
  { icon: Search, label: 'Content and SEO checklist that shows what blocks indexing' },
];

export default function BrandingEditor({
  venueId,
  slug,
  venue,
  draft,
  published,
}: {
  venueId: string;
  slug: string;
  venue: any;
  draft: any | null;
  published: any | null;
}) {
  const raw = draft?.config ?? published?.config ?? null;
  const config = resolveSiteConfigFromBranding(raw, {
    about: venue?.about,
    seoTitle: venue?.seo_title,
    seoDescription: venue?.seo_description,
  });
  const template = SITE_TEMPLATES[config.templateId];
  const archetypeName = isVenueArchetypeId(config.archetypeId)
    ? VENUE_ARCHETYPES[config.archetypeId].name
    : template.name;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border bg-[var(--site-hero-background,#0b241a)] px-5 py-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">Site Studio</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {published ? <Badge variant="glass">Published v{published.version ?? ''}</Badge> : <Badge variant="glass">Not published</Badge>}
            {draft ? <Badge variant="lime">Draft v{draft.version ?? ''}</Badge> : null}
          </div>
        </div>
        <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.03em]">{venue?.name ?? 'Your venue website'}</h3>
        <p className="mt-1 max-w-xl text-[11px] leading-5 text-white/65">
          Current template: {archetypeName}.{' '}
          {ENABLE_CUSTOM_STUDIO
            ? 'Open the Studio to switch archetypes, edit content and publish a version.'
            : `Showing ${ACTIVE_TEMPLATE_IDS.length} mobile-verified primary templates. Preview or open your live booking link anytime.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ENABLE_CUSTOM_STUDIO ? (
            <Link href={`/owner/venues/${venueId}/website/studio`} className={cn(buttonVariants({ variant: 'premium' }), 'h-11')}>
              Open Site Studio <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : null}
          <a href={`/t/${slug}/book`} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'premium' }), 'h-11')}>
            Open Direct /book Link <ExternalLink className="size-4" aria-hidden />
          </a>
          <Link href={`/owner/venues/${venueId}/website/preview`} className={cn(buttonVariants({ variant: 'glass' }), 'h-11')}>
            <Eye className="size-4" aria-hidden /> Preview saved draft
          </Link>
          <a href={`/t/${slug}`} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'glass' }), 'h-11')}>
            <ExternalLink className="size-4" aria-hidden /> View public page
          </a>
        </div>
      </div>

      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <ul className="space-y-2.5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.label} className="flex items-start gap-2.5 text-[11px] leading-5 text-muted-foreground">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                {item.label}
              </li>
            );
          })}
        </ul>
        <div className="space-y-3 rounded-xl border border-border bg-background p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            <History className="size-3.5" aria-hidden /> Version history
          </p>
          <p className="text-[10px] leading-5 text-muted-foreground">
            Preview opens the saved draft with the same renderer as the public site, including restore as draft.
            Publishing requires a verified mobile.
          </p>
          <Link
            href={`/owner/venues/${venueId}/website/preview`}
            className="inline-flex min-h-11 items-center gap-1.5 text-[10px] font-bold text-primary underline-offset-4 hover:underline"
          >
            History and revert <ArrowRight className="size-3" aria-hidden />
          </Link>
          <p className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
            <Check className="size-3.5 text-primary" aria-hidden />
            Drafts stay private until published.
          </p>
        </div>
      </div>
    </div>
  );
}
