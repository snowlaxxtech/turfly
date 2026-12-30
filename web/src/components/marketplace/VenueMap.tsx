'use client';

import { useMemo } from 'react';
import { FreeStreetMap, type FreeMapMarker } from '@/components/maps/FreeStreetMap';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';

export interface VenueMapVenue {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  rating: number;
  starting_price_paise: number;
  lat: number | null;
  lng: number | null;
}

interface VenueMapProps {
  venues: VenueMapVenue[];
  className?: string;
}

function hasCoordinates(venue: VenueMapVenue): venue is VenueMapVenue & { lat: number; lng: number } {
  const { lat, lng } = venue;
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return !(lat === 0 && lng === 0);
}

export default function VenueMap({ venues, className }: VenueMapProps) {
  const markers: FreeMapMarker[] = useMemo(
    () =>
      venues.filter(hasCoordinates).map((venue) => ({
        id: venue.id,
        lat: venue.lat,
        lng: venue.lng,
        title: venue.name,
        subtitle: [venue.locality, venue.city].filter(Boolean).join(', '),
        href: `/t/${venue.slug}`,
        rating: Number(venue.rating) || null,
        priceLabel:
          venue.starting_price_paise > 0
            ? `${formatPaiseToRupees(venue.starting_price_paise)}/hr`
            : null,
      })),
    [venues]
  );

  return (
    <div
      role="region"
      aria-label="Venue map"
      className={cn('relative w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-sm', className)}
    >
      <div className="h-[420px] w-full sm:h-[540px]">
        <FreeStreetMap
          markers={markers}
          zoom={markers.length === 1 ? 14 : 11}
          ariaLabel="Published turfs street map powered by OpenFreeMap"
        />
      </div>
      {markers.length === 0 ? (
        <div className="pointer-events-none absolute inset-x-4 top-3 z-10 mx-auto max-w-sm rounded-xl border border-border bg-card/95 px-4 py-3 text-center shadow-sm backdrop-blur">
          <p className="text-xs font-bold text-foreground">No venues with map coordinates</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Try another filter or open the list view.</p>
        </div>
      ) : null}
    </div>
  );
}
