'use client';

import dynamic from 'next/dynamic';
import * as React from 'react';
import { Check, Copy, MapPin, Navigation } from 'lucide-react';

const VenueMapPreview = dynamic(() => import('./VenueMapPreview'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-muted/60">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Loading map</p>
    </div>
  ),
});

function hasCoordinates(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return !(lat === 0 && lng === 0);
}

export function VenueMapCard({
  venueName,
  addressLines,
  mapsHref,
  lat,
  lng,
}: {
  venueName: string;
  addressLines: string[];
  mapsHref: string | null;
  lat?: number | null;
  lng?: number | null;
}) {
  const [copied, setCopied] = React.useState(false);
  const coordinates = hasCoordinates(lat, lng);
  const address = addressLines.join(', ');

  const copyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative h-48 w-full bg-secondary sm:h-56">
        {coordinates && typeof lat === 'number' && typeof lng === 'number' ? (
          <VenueMapPreview lat={lat} lng={lng} label={venueName} />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent 0 31px, hsl(var(--border)) 31px 32px), repeating-linear-gradient(90deg, transparent 0 31px, hsl(var(--border)) 31px 32px), radial-gradient(circle at 30% 25%, hsl(var(--primary) / 0.16), transparent 24rem)',
            }}
          />
        )}
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
          <MapPin className="size-3.5 text-primary" aria-hidden />
          {coordinates ? 'Map preview' : 'Location card'}
        </span>
      </div>

      <div className="p-4">
        {addressLines.length > 0 ? (
          <address className="not-italic text-sm leading-6 text-muted-foreground">
            {addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">Contact the venue for the address.</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {mapsHref ? (
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <Navigation className="size-3.5" aria-hidden />
              Open in Google Maps
            </a>
          ) : null}
          <button
            type="button"
            onClick={copyAddress}
            disabled={!address}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50"
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Address copied' : 'Copy address'}
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
          The map uses OpenStreetMap. Route details open in Google Maps.
        </p>
      </div>
    </div>
  );
}
