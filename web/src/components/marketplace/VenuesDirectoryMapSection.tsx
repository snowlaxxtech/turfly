'use client';

import * as React from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import VenueMap, { type VenueMapVenue } from '@/components/marketplace/VenueMap';
import { NumberOdometer } from '@/components/ui/NumberOdometer';

export function VenuesDirectoryMapSection({
  venues,
}: {
  venues: VenueMapVenue[];
}) {
  const [open, setOpen] = React.useState(false);
  const mappedCount = React.useMemo(
    () =>
      venues.filter(
        (v) =>
          typeof v.lat === 'number' &&
          typeof v.lng === 'number' &&
          Number.isFinite(v.lat) &&
          Number.isFinite(v.lng) &&
          !(v.lat === 0 && v.lng === 0)
      ).length,
    [venues]
  );

  if (mappedCount === 0) return null;

  return (
    <section aria-label="Interactive turf map" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
            <MapPin className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
              Explore <NumberOdometer value={mappedCount} /> mapped turfs on Street Map
            </h2>
            <p className="text-xs text-muted-foreground">
              Interactive vector map powered by OpenFreeMap &amp; OpenStreetMap.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
        >
          <span>{open ? 'Hide street map' : 'Show street map'}</span>
          <ChevronDown
            className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
      </div>

      {open ? (
        <div className="mt-4">
          <VenueMap venues={venues} />
        </div>
      ) : null}
    </section>
  );
}
