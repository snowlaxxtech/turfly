'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { Check, ExternalLink, History, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  publishWebsitePreviewAction,
  restoreWebsitePreviewVersionAction,
  type VenueSitePreviewActionState,
} from '@/app/owner/venues/[venueId]/website/preview/actions';

export interface VenueSitePreviewVersionOption {
  id: string;
  version: number;
  status: 'draft' | 'published' | 'superseded';
  createdAt: string;
  publishedAt: string | null;
}

export interface VenueSitePreviewControlsProps {
  venueId: string;
  draftVersionId: string | null;
  draftVersionNumber: number | null;
  publishedVersionNumber: number | null;
  versions: VenueSitePreviewVersionOption[];
  publicHref: string;
  websiteHref: string;
}

const INITIAL_STATE: VenueSitePreviewActionState = { ok: false };

function statusBadge(status: VenueSitePreviewVersionOption['status']) {
  if (status === 'published') return <Badge>Published</Badge>;
  if (status === 'draft') return <Badge variant="warn">Draft</Badge>;
  return <Badge variant="outline">Superseded</Badge>;
}

function formatDate(value: string | null): string {
  if (!value) return 'Not published';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function VenueSitePreviewControls({
  venueId,
  draftVersionId,
  draftVersionNumber,
  publishedVersionNumber,
  versions,
  publicHref,
  websiteHref,
}: VenueSitePreviewControlsProps) {
  const router = useRouter();
  const [publishState, publishAction, publishing] = useActionState(
    async (_state: VenueSitePreviewActionState, formData: FormData) =>
      publishWebsitePreviewAction(null, formData),
    INITIAL_STATE
  );
  const [restoreState, restoreAction, restoring] = useActionState(
    async (_state: VenueSitePreviewActionState, formData: FormData) =>
      restoreWebsitePreviewVersionAction(null, formData),
    INITIAL_STATE
  );

  React.useEffect(() => {
    if (publishState.ok || restoreState.ok) router.refresh();
  }, [publishState.ok, restoreState.ok, router]);

  const latestVersions = versions.slice(0, 12);

  return (
    <div className="border-b border-border bg-background">
      <div className="container-wide flex flex-col gap-3 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">Website preview</h1>
              {draftVersionNumber ? <Badge variant="warn">Draft v{draftVersionNumber}</Badge> : null}
              {!draftVersionNumber && publishedVersionNumber ? <Badge>Published v{publishedVersionNumber}</Badge> : null}
              <Badge variant="outline">No index</Badge>
            </div>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-muted-foreground">
              Preview uses the same renderer as the public site. Booking is disabled and this page is excluded from
              search. Draft edits stay private until you publish.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href={websiteHref} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
              Back to website
            </Link>
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <ExternalLink /> Open public page
            </a>
            <form action={publishAction}>
              <input type="hidden" name="venue_id" value={venueId} />
              {draftVersionId ? <input type="hidden" name="version_id" value={draftVersionId} /> : null}
              <Button type="submit" size="sm" disabled={!draftVersionId} loading={publishing}>
                <Check /> Publish draft
              </Button>
            </form>
          </div>
        </div>

        {(publishState.error || restoreState.error) && (
          <p role="alert" className="text-[11px] font-semibold text-destructive">
            {publishState.error || restoreState.error}
          </p>
        )}
        {(publishState.message || restoreState.message) && (
          <p role="status" className="text-[11px] font-semibold text-primary">
            {publishState.message || restoreState.message}
          </p>
        )}

        <details className="border border-border bg-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[11px] font-bold text-foreground">
            <History className="size-3.5 text-primary" aria-hidden />
            Version history
            <span className="font-medium text-muted-foreground">({versions.length})</span>
          </summary>
          <div className="border-t border-border">
            {latestVersions.length === 0 ? (
              <p className="px-3 py-4 text-[11px] text-muted-foreground">
                No saved versions yet. Save a draft from the website editor first.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {latestVersions.map((version) => (
                  <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-foreground">v{version.version}</span>
                      {statusBadge(version.status)}
                      <span className="text-[10px] text-muted-foreground">
                        {version.status === 'published'
                          ? `Published ${formatDate(version.publishedAt)}`
                          : `Saved ${formatDate(version.createdAt)}`}
                      </span>
                    </div>
                    <form action={restoreAction}>
                      <input type="hidden" name="venue_id" value={venueId} />
                      <input type="hidden" name="version_id" value={version.id} />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={restoring || version.status === 'draft'}
                        loading={restoring}
                      >
                        <RotateCcw /> Restore as draft
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}
