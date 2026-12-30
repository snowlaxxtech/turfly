'use client';

import * as React from 'react';
import { Check, Copy, Compass, Layers, MapPin, Navigation } from 'lucide-react';
import { FreeStreetMap } from '@/components/maps/FreeStreetMap';
import { resolveGoogleMapsEmbedUrl } from '@/lib/maps';

function parseCoordinate(value: number | string | null | undefined): number | null {
  const num = typeof value === 'string' ? Number(value) : value;
  if (typeof num !== 'number' || !Number.isFinite(num)) return null;
  return num;
}

function hasCoordinates(lat: number | null | undefined, lng: number | null | undefined): boolean {
  const nLat = parseCoordinate(lat);
  const nLng = parseCoordinate(lng);
  if (nLat === null || nLng === null) return false;
  if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return false;
  return !(nLat === 0 && nLng === 0);
}

type MapCardViewMode = 'openfreemap' | 'roadmap' | 'satellite';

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
  const [mapView, setMapView] = React.useState<MapCardViewMode>(() =>
    coordinates ? 'openfreemap' : 'roadmap'
  );
  const address = addressLines.join(', ');

  React.useEffect(() => {
    setMapView(coordinates ? 'openfreemap' : 'roadmap');
  }, [coordinates]);

  const googleEmbedMode = mapView === 'satellite' ? 'satellite' : 'roadmap';
  const embedUrl = React.useMemo(
    () =>
      resolveGoogleMapsEmbedUrl(
        {
          name: venueName,
          address: address || null,
          lat: coordinates ? lat : null,
          lng: coordinates ? lng : null,
        },
        googleEmbedMode
      ),
    [venueName, address, coordinates, lat, lng, googleEmbedMode]
  );

  const openFreeMarkers = React.useMemo(() => {
    if (!coordinates || typeof lat !== 'number' || typeof lng !== 'number') return [];
    return [
      {
        id: venueName,
        lat,
        lng,
        title: venueName,
        subtitle: address || null,
      },
    ];
  }, [coordinates, lat, lng, venueName, address]);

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
      <div className="relative h-64 w-full bg-secondary sm:h-72">
        {coordinates && mapView === 'openfreemap' ? (
          <FreeStreetMap
            markers={openFreeMarkers}
            center={[lat as number, lng as number]}
            zoom={15}
            ariaLabel={`OpenFreeMap street view for ${venueName}`}
          />
        ) : embedUrl ? (
          <iframe
            title={`Google Map for ${venueName}`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            className="h-full w-full border-0"
          />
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

        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
            <MapPin className="size-3.5 text-primary" aria-hidden />
            {mapView === 'openfreemap' && coordinates
              ? 'OpenFreeMap · Exact pin'
              : coordinates
                ? 'Google Maps · Exact pin'
                : 'Google Maps'}
          </span>

          {embedUrl || coordinates ? (
            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border bg-card/95 p-1 shadow-sm backdrop-blur">
              {coordinates ? (
                <button
                  type="button"
                  onClick={() => setMapView('openfreemap')}
                  aria-pressed={mapView === 'openfreemap'}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    mapView === 'openfreemap'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:text-primary'
                  }`}
                >
                  <Compass className="size-3" aria-hidden />
                  Street
                </button>
              ) : null}
              {embedUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => setMapView('roadmap')}
                    aria-pressed={mapView === 'roadmap'}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                      mapView === 'roadmap'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:text-primary'
                    }`}
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapView('satellite')}
                    aria-pressed={mapView === 'satellite'}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                      mapView === 'satellite'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:text-primary'
                    }`}
                  >
                    <Layers className="size-3" aria-hidden />
                    Satellite
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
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
      </div>
    </div>
  );
}
