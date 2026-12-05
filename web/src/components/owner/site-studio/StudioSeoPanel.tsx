'use client';

import { AlertTriangle, Check, X } from 'lucide-react';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  assessSiteIndexingReadiness,
  type SiteConfig,
  type SiteContent,
} from '@/lib/venue-site';

export function StudioSeoPanel({
  config,
  venueName,
  onChange,
}: {
  config: SiteConfig;
  venueName: string;
  onChange: (next: SiteConfig) => void;
}) {
  const readiness = assessSiteIndexingReadiness(config);
  const setContent = (patch: Partial<SiteContent>) =>
    onChange({ ...config, content: { ...config.content, ...patch } });

  return (
    <div className="space-y-6">
      <section aria-labelledby="studio-seo-title">
        <h2 id="studio-seo-title" className="font-display text-sm font-bold text-foreground">
          Search listing
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          The title and description used in search results and shared links.
        </p>
        <div className="mt-3 grid gap-3">
          <div>
            <Label htmlFor="studio-seo-title-input">SEO title</Label>
            <Input
              id="studio-seo-title-input"
              value={config.content.seoTitle ?? ''}
              maxLength={70}
              onChange={(event) => setContent({ seoTitle: event.target.value || null })}
              placeholder={`${venueName} booking, live slots and prices`}
              className="mt-1.5"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span>15 to 70 characters.</span>
              <span>{(config.content.seoTitle ?? '').length}/70</span>
            </div>
          </div>
          <div>
            <Label htmlFor="studio-seo-description">SEO description</Label>
            <Textarea
              id="studio-seo-description"
              value={config.content.seoDescription ?? ''}
              maxLength={320}
              onChange={(event) => setContent({ seoDescription: event.target.value || null })}
              placeholder="What players can book, where the venue is, the sports it supports and how payment works."
              className="mt-1.5"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span>70 to 320 characters.</span>
              <span>{(config.content.seoDescription ?? '').length}/320</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="studio-readiness-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="studio-readiness-title" className="font-display text-sm font-bold text-foreground">
              Content readiness
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Public pages stay out of search until the blocking checks pass.
            </p>
          </div>
          <span
            className={cn(
              'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em]',
              readiness.indexable
                ? 'border-primary/25 bg-primary/10 text-primary'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
            )}
          >
            {readiness.indexable ? 'Ready for search' : `${readiness.blockers.length} blocking`}
          </span>
        </div>

        <div className="mt-3 rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Score</span>
            <span className="font-display text-lg font-bold tabular-nums text-foreground">{readiness.score}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full transition-[width]', readiness.indexable ? 'bg-primary' : 'bg-amber-500')}
              style={{ width: `${readiness.score}%` }}
            />
          </div>
        </div>

        <ul className="mt-3 space-y-1.5">
          {readiness.checks.map((check) => (
            <li
              key={check.id}
              className={cn(
                'flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px]',
                check.ok
                  ? 'border-border bg-card text-muted-foreground'
                  : check.blocking
                    ? 'border-amber-500/30 bg-amber-500/[0.06] text-foreground'
                    : 'border-border bg-card text-foreground',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full',
                  check.ok ? 'bg-primary/10 text-primary' : check.blocking ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-muted text-muted-foreground',
                )}
              >
                {check.ok ? <Check className="size-2.5" aria-hidden /> : check.blocking ? <AlertTriangle className="size-2.5" aria-hidden /> : <X className="size-2.5" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">{check.label}</span>
              {check.blocking ? (
                <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Blocking</span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
