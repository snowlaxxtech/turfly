'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  History,
  LayoutTemplate,
  ListTree,
  PenLine,
  Save,
  Search,
  Undo2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { applySiteTemplate, type SiteConfig, type SiteTemplateId } from '@/lib/venue-site';
import {
  publishStudioDraftAction,
  saveStudioDraftAction,
  type StudioActionState,
} from '@/app/owner/venues/[venueId]/website/studio/actions';
import { StudioDesignPanel } from './StudioDesignPanel';
import { StudioSectionsPanel } from './StudioSectionsPanel';
import { StudioContentPanel } from './StudioContentPanel';
import { StudioSeoPanel } from './StudioSeoPanel';
import { StudioPreview, type StudioPreviewCourt, type StudioPreviewVenue } from './StudioPreview';

const INITIAL_STATE: StudioActionState = { ok: false };

export interface SiteStudioProps {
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
  courts: StudioPreviewCourt[];
  initialConfig: SiteConfig;
  draftVersionId: string | null;
  draftVersion: number | null;
  publishedVersion: number | null;
  publicHref: string;
  previewHref: string;
}

export function SiteStudio({
  venueId,
  slug,
  venueName,
  locality,
  city,
  sports,
  startingPricePaise,
  rating,
  reviewCount,
  logoUrl,
  heroImage,
  gallery,
  tagline,
  about,
  courts,
  initialConfig,
  draftVersionId,
  draftVersion,
  publishedVersion,
  publicHref,
  previewHref,
}: SiteStudioProps) {
  const router = useRouter();
  const [config, setConfig] = React.useState<SiteConfig>(initialConfig);
  const [baseline, setBaseline] = React.useState<SiteConfig>(initialConfig);
  const [draftId, setDraftId] = React.useState<string | null>(draftVersionId);
  const [draft, setDraft] = React.useState<number | null>(draftVersion);
  const [published, setPublished] = React.useState<number | null>(publishedVersion);
  const [saveState, saveAction, saving] = useActionState(
    async (state: StudioActionState, formData: FormData) => saveStudioDraftAction(state, formData),
    INITIAL_STATE,
  );
  const [publishState, publishAction, publishing] = useActionState(
    async (state: StudioActionState, formData: FormData) => publishStudioDraftAction(state, formData),
    INITIAL_STATE,
  );

  const configRef = React.useRef(config);
  configRef.current = config;
  const dirty = JSON.stringify(config) !== JSON.stringify(baseline);

  React.useEffect(() => {
    if (!saveState.ok) return;
    setBaseline(configRef.current);
    if (typeof saveState.version === 'number') setDraft(saveState.version);
    if (saveState.versionId) setDraftId(saveState.versionId);
    router.refresh();
  }, [saveState, router]);

  React.useEffect(() => {
    if (!publishState.ok) return;
    setBaseline(configRef.current);
    setDraft(null);
    setDraftId(null);
    if (typeof publishState.version === 'number') setPublished(publishState.version);
    router.refresh();
  }, [publishState, router]);

  const previewVenue: StudioPreviewVenue = {
    venueId,
    slug,
    venueName,
    locality,
    city,
    sports,
    startingPricePaise,
    rating,
    reviewCount,
    logoUrl,
    heroImage,
    gallery,
    tagline,
    about,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Site Studio</h1>
            {published ? <Badge>Published v{published}</Badge> : <Badge variant="outline">Not published</Badge>}
            {draft ? <Badge variant="warn">Draft v{draft}</Badge> : null}
            {dirty ? <Badge variant="secondary">Unsaved edits</Badge> : null}
          </div>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-muted-foreground">
            Design the public venue website, write the content, then save a draft and publish. Publishing requires a
            verified mobile and re-checks your membership on the server.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={previewHref} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            <Eye /> Preview draft
          </Link>
          <Link href={previewHref} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            <History /> Version history and revert
          </Link>
          <a href={publicHref} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            <ExternalLink /> Public page
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <form id="studio-save-form" action={saveAction} className="contents">
          <input type="hidden" name="venue_id" value={venueId} />
          <input type="hidden" name="config" value={JSON.stringify(config)} />
        </form>
        <Button type="submit" form="studio-save-form" loading={saving}>
          <Save /> Save draft
        </Button>
        <form action={publishAction}>
          <input type="hidden" name="venue_id" value={venueId} />
          <Button type="submit" variant="premium" loading={publishing} disabled={!draftId || dirty || saving}>
            <Check /> Publish latest draft
          </Button>
        </form>
        {dirty ? (
          <Button type="button" variant="ghost" onClick={() => setConfig(baseline)}>
            <Undo2 /> Discard edits
          </Button>
        ) : null}
        <span className="ml-auto text-[10px] font-semibold text-muted-foreground">
          {dirty ? 'Save before publishing the latest edits.' : draftId ? 'Latest draft is ready to publish.' : 'Save a draft first.'}
        </span>
      </div>

      {saveState.error || publishState.error ? (
        <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-[11px] font-semibold text-destructive">
          {saveState.error || publishState.error}
        </p>
      ) : null}
      {saveState.message || publishState.message ? (
        <p role="status" className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-[11px] font-semibold text-primary">
          {saveState.message || publishState.message}
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Tabs defaultValue="design">
          <TabsList className="h-auto w-full flex-wrap justify-start rounded-xl p-1">
            <TabsTrigger value="design" className="min-h-11 gap-1.5">
              <LayoutTemplate className="size-3.5" aria-hidden /> Design
            </TabsTrigger>
            <TabsTrigger value="sections" className="min-h-11 gap-1.5">
              <ListTree className="size-3.5" aria-hidden /> Sections
            </TabsTrigger>
            <TabsTrigger value="content" className="min-h-11 gap-1.5">
              <PenLine className="size-3.5" aria-hidden /> Content
            </TabsTrigger>
            <TabsTrigger value="seo" className="min-h-11 gap-1.5">
              <Search className="size-3.5" aria-hidden /> SEO and readiness
            </TabsTrigger>
          </TabsList>

          <TabsContent value="design" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <StudioDesignPanel
              config={config}
              venueName={venueName}
              onChange={setConfig}
              onSwitchTemplate={(templateId: SiteTemplateId) =>
                setConfig({ ...applySiteTemplate(configRef.current, templateId), archetypeId: null })
              }
            />
          </TabsContent>
          <TabsContent value="sections" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <StudioSectionsPanel config={config} onChange={setConfig} />
          </TabsContent>
          <TabsContent value="content" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <StudioContentPanel config={config} onChange={setConfig} />
          </TabsContent>
          <TabsContent value="seo" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <StudioSeoPanel config={config} venueName={venueName} onChange={setConfig} />
          </TabsContent>
        </Tabs>

        <aside className="space-y-3 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Live preview</p>
            <span className="text-[9px] font-semibold text-muted-foreground">Unsaved edits included</span>
          </div>
          <StudioPreview config={config} venue={previewVenue} courts={courts} />
          <div className="rounded-xl border border-border bg-card p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Publishing</p>
            <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
              Drafts stay private. Publishing creates a new public version and revalidates the venue page. Old versions
              stay in history and can be restored as a new draft.
            </p>
            <Link
              href={`/owner/venues/${venueId}/website`}
              className="mt-2 inline-flex min-h-11 items-center gap-1 text-[10px] font-bold text-primary underline-offset-4 hover:underline"
            >
              Back to website settings
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
