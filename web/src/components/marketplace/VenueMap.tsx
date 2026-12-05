'use client';

import 'leaflet/dist/leaflet.css';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Star } from 'lucide-react';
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

type LeafletApi = typeof import('leaflet');
type LeafletModule = LeafletApi & { default?: LeafletApi };
type ReactLeafletApi = typeof import('react-leaflet');
type MapModules = { leaflet: LeafletApi; reactLeaflet: ReactLeafletApi };
type MappedVenue = VenueMapVenue & { lat: number; lng: number };
type LatLngTuple = [number, number];

const INDIA_CENTER: LatLngTuple = [20.5937, 78.9629];
const INDIA_ZOOM = 4;

let modulesPromise: Promise<MapModules> | null = null;

function loadMapModules(): Promise<MapModules> {
  if (!modulesPromise) {
    modulesPromise = Promise.all([import('leaflet'), import('react-leaflet')]).then(([leafletModule, reactLeaflet]) => {
      const leafletExport = leafletModule as LeafletModule;
      return { leaflet: leafletExport.default ?? leafletExport, reactLeaflet };
    });
  }
  return modulesPromise;
}

function hasCoordinates(venue: VenueMapVenue): venue is MappedVenue {
  const { lat, lng } = venue;
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return !(lat === 0 && lng === 0);
}

function MapFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="region"
      aria-label="Venue map"
      className={cn('relative w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-sm', className)}
    >
      <style>{`
        .turfly-map { background: hsl(var(--muted)); font-family: var(--font-sans), system-ui, sans-serif; }
        .turfly-map .leaflet-control-attribution { background: hsl(var(--card) / 0.88); color: hsl(var(--muted-foreground)); font-size: 9px; padding: 2px 6px; border-radius: 6px 0 0 0; }
        .turfly-map .leaflet-control-attribution a { color: hsl(var(--primary)); }
        .turfly-map .leaflet-bar { border: 1px solid hsl(var(--border)); box-shadow: 0 6px 20px hsl(var(--foreground) / 0.1); }
        .turfly-map .leaflet-bar a,
        .turfly-map .leaflet-bar a:hover { background-color: hsl(var(--card)); color: hsl(var(--foreground)); border-bottom-color: hsl(var(--border)); }
        .turfly-map .leaflet-popup-content-wrapper,
        .turfly-map .leaflet-popup-tip { background: hsl(var(--card)); color: hsl(var(--foreground)); }
        .turfly-map .leaflet-popup-content-wrapper { border: 1px solid hsl(var(--border)); border-radius: 14px; box-shadow: 0 16px 40px hsl(var(--foreground) / 0.16); }
        .turfly-map .leaflet-popup-content { margin: 14px 16px; }
        .turfly-map a.leaflet-popup-close-button { color: hsl(var(--muted-foreground)); }
        .turfly-map .leaflet-marker-icon:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 3px; border-radius: 9999px; }
      `}</style>
      <div className="h-[420px] w-full sm:h-[540px]">{children}</div>
    </div>
  );
}

function MapLoading() {
  return (
    <div className="flex h-full items-center justify-center bg-muted/70">
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground">Loading map…</p>
    </div>
  );
}

function FitBounds({
  useMap,
  leaflet,
  positions,
}: {
  useMap: ReactLeafletApi['useMap'];
  leaflet: LeafletApi;
  positions: LatLngTuple[];
}) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 0) {
      map.setView(INDIA_CENTER, INDIA_ZOOM);
      return;
    }
    if (positions.length === 1) {
      map.setView(positions[0], 13);
      return;
    }
    map.fitBounds(leaflet.latLngBounds(positions), { padding: [48, 48], maxZoom: 14 });
  }, [leaflet, map, positions]);

  return null;
}

function VenueMapCanvas({ venues, className }: VenueMapProps) {
  const [modules, setModules] = useState<MapModules | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMapModules()
      .then((loaded) => {
        if (!cancelled) setModules(loaded);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const points = useMemo(
    () =>
      venues.filter(hasCoordinates).map((venue) => ({
        venue,
        position: [venue.lat, venue.lng] as LatLngTuple,
      })),
    [venues],
  );

  const positions = useMemo(() => points.map((point) => point.position), [points]);

  if (failed) {
    return (
      <MapFrame className={className}>
        <div className="flex h-full items-center justify-center px-6 text-center">
          <div>
            <p className="font-display text-sm font-bold text-foreground">Map could not load</p>
            <p className="mt-1 text-xs text-muted-foreground">Use the list view to browse venues.</p>
          </div>
        </div>
      </MapFrame>
    );
  }

  if (!modules) {
    return (
      <MapFrame className={className}>
        <MapLoading />
      </MapFrame>
    );
  }

  const { leaflet, reactLeaflet } = modules;
  const { MapContainer, Marker, Popup, TileLayer } = reactLeaflet;

  const markerIcon = leaflet.divIcon({
    className: 'turfly-map-pin',
    html: '<span style="display:flex;height:28px;width:28px;align-items:center;justify-content:center;border-radius:9999px;border:2px solid hsl(var(--card));background:hsl(var(--primary));box-shadow:0 8px 20px hsl(var(--foreground) / 0.25)"><span style="height:8px;width:8px;border-radius:9999px;background:hsl(var(--accent))"></span></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });

  return (
    <MapFrame className={className}>
      <MapContainer
        center={positions[0] ?? INDIA_CENTER}
        zoom={positions.length > 0 ? 11 : INDIA_ZOOM}
        minZoom={3}
        scrollWheelZoom={false}
        className="turfly-map h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          subdomains={['a', 'b', 'c']}
          maxZoom={19}
        />
        <FitBounds useMap={reactLeaflet.useMap} leaflet={leaflet} positions={positions} />
        {points.map(({ venue, position }) => (
          <Marker key={venue.id} position={position} icon={markerIcon} title={venue.name} alt={`${venue.name} location`}>
            <Popup>
              <div className="min-w-[190px] space-y-2">
                <div>
                  <p className="font-display text-sm font-bold leading-tight text-foreground">{venue.name}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    {venue.locality}, {venue.city}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <Star className="size-3 fill-lime-400 text-lime-400" aria-hidden="true" />
                    {Number(venue.rating).toFixed(1)}
                  </span>
                  <span className="tabular-nums text-foreground">
                    {formatPaiseToRupees(venue.starting_price_paise)}
                    <span className="font-bold text-muted-foreground">/hr</span>
                  </span>
                </div>
                <Link
                  href={`/t/${venue.slug}`}
                  aria-label={`View ${venue.name}`}
                  className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-primary px-3 text-[11px] font-black text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  View venue
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {positions.length === 0 && (
        <div className="pointer-events-none absolute inset-x-4 top-3 z-[500] mx-auto max-w-sm rounded-xl border border-border bg-card/95 px-4 py-3 text-center shadow-sm backdrop-blur">
          <p className="text-xs font-bold text-foreground">No venues with map coordinates</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Try another filter or open the list view.</p>
        </div>
      )}
    </MapFrame>
  );
}

const VenueMap = dynamic(() => Promise.resolve(VenueMapCanvas), {
  ssr: false,
  loading: () => (
    <MapFrame>
      <MapLoading />
    </MapFrame>
  ),
});

export default VenueMap;
