'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useState } from 'react';

type LeafletApi = typeof import('leaflet');
type LeafletModule = LeafletApi & { default?: LeafletApi };
type ReactLeafletApi = typeof import('react-leaflet');
type MapModules = { leaflet: LeafletApi; reactLeaflet: ReactLeafletApi };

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

export default function VenueMapPreview({
  lat,
  lng,
  label,
}: {
  lat: number;
  lng: number;
  label: string;
}) {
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

  if (failed) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/60 px-4 text-center">
        <p className="text-xs text-muted-foreground">The map preview could not load. Use the directions link.</p>
      </div>
    );
  }

  if (!modules) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/60">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Loading map</p>
      </div>
    );
  }

  const { leaflet, reactLeaflet } = modules;
  const { MapContainer, Marker, TileLayer } = reactLeaflet;
  const markerIcon = leaflet.divIcon({
    className: 'turfly-map-pin',
    html: '<span style="display:flex;height:26px;width:26px;align-items:center;justify-content:center;border-radius:9999px;border:2px solid hsl(var(--card));background:hsl(var(--primary));box-shadow:0 8px 20px hsl(var(--foreground) / 0.25)"><span style="height:8px;width:8px;border-radius:9999px;background:hsl(var(--accent))"></span></span>',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

  return (
    <div role="region" aria-label={`Map preview for ${label}`} className="h-full w-full">
      <MapContainer
        center={[lat, lng]}
        zoom={15}
        minZoom={4}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          subdomains={['a', 'b', 'c']}
          maxZoom={19}
        />
        <Marker position={[lat, lng]} icon={markerIcon} title={label} alt={label} />
      </MapContainer>
    </div>
  );
}
