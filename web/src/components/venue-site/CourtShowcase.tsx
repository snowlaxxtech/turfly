'use client';

import * as React from 'react';
import { ArrowRight, Clock3, LayoutGrid } from 'lucide-react';
import { CourtTile } from '@/components/ui/CourtTile';
import type { SportIconName } from '@/components/icons/SportIcon';
import { cn } from '@/lib/utils';

export interface CourtShowcaseItem {
  id: string;
  name: string;
  description: string | null;
  sports: string[];
  icon: SportIconName;
  durationMinutes: number;
  price: string | null;
  surface: string | null;
}

export function CourtShowcase({
  courts,
  gridClassName,
  bookHref,
  canBook,
}: {
  courts: CourtShowcaseItem[];
  gridClassName: string;
  bookHref: string;
  canBook: boolean;
}) {
  const [selectedId, setSelectedId] = React.useState(courts[0]?.id ?? '');
  const selected = courts.find((court) => court.id === selectedId) ?? courts[0] ?? null;

  if (!selected) return null;

  return (
    <div>
      <ul className={cn('site-court-grid mt-6', gridClassName)} aria-label="Pick a court">
        {courts.map((court) => (
          <li key={court.id} className="site-court-card">
            <CourtTile
              name={court.name}
              sport={court.sports[0] ?? 'Multi sport'}
              icon={court.icon}
              surface={court.surface ?? undefined}
              price={court.price ?? undefined}
              active={court.id === selected.id}
              onClick={() => setSelectedId(court.id)}
              aria-label={`Show ${court.name}`}
            />
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-col gap-3 rounded-[var(--site-radius-lg)] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <LayoutGrid className="size-3.5 text-primary" aria-hidden />
            Selected court
          </p>
          <p className="mt-1 truncate font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
            {selected.name}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5 text-primary" aria-hidden />
              {selected.durationMinutes} minute sessions
            </span>
            {selected.sports.length > 0 ? <span>{selected.sports.join(', ')}</span> : null}
            {selected.surface ? <span>{selected.surface}</span> : null}
          </p>
          {selected.description ? (
            <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-foreground">{selected.description}</p>
          ) : null}
        </div>
        <a
          href={bookHref}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--site-radius-sm)] bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {canBook ? `Check ${selected.name} times` : 'Contact the venue'}
          <ArrowRight className="size-4" aria-hidden />
        </a>
      </div>
    </div>
  );
}
