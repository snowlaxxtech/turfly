'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type FreeMapStyleVariant = 'liberty' | 'bright' | 'osm';

export interface FreeMapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string | null;
  href?: string | null;
  priceLabel?: string | null;
  rating?: number | null;
}

export interface FreeStreetMapProps {
  markers: FreeMapMarker[];
  center?: [number, number];
  zoom?: number;
  styleVariant?: FreeMapStyleVariant;
  interactivePin?: boolean;
  onPinMove?: (coords: { lat: number; lng: number }) => void;
  ariaLabel?: string;
  className?: string;
  scrollZoom?: boolean;
}

type MapLibreModule = typeof import('maplibre-gl');
type MapLibreInstance = import('maplibre-gl').Map;
type MapLibreMarker = import('maplibre-gl').Marker;
type StyleSpecification = import('maplibre-gl').StyleSpecification;

const DEFAULT_INDIA_CENTER: [number, number] = [20.5937, 78.9629];

const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function resolveStyle(variant: FreeMapStyleVariant): string | StyleSpecification {
  if (variant === 'bright') return 'https://tiles.openfreemap.org/styles/bright';
  if (variant === 'liberty') return 'https://tiles.openfreemap.org/styles/liberty';
  return OSM_RASTER_STYLE;
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return !(lat === 0 && lng === 0);
}

function buildPinElement(draggable: boolean): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'width:28px',
    'height:28px',
    'border-radius:9999px',
    'border:2.5px solid #ffffff',
    'background:#0f7640',
    'box-shadow:0 8px 20px rgba(10, 22, 16, 0.35)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    draggable ? 'cursor:grab' : 'cursor:pointer',
  ].join(';');
  const dot = document.createElement('span');
  dot.style.cssText =
    'width:9px;height:9px;border-radius:9999px;background:#c9f16c;display:block;';
  el.appendChild(dot);
  return el;
}

function buildPopupContent(item: FreeMapMarker): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText =
    'min-width:190px;max-width:240px;display:grid;gap:6px;font-family:var(--font-sans),system-ui,sans-serif;color:#0f172a;';

  const title = document.createElement('p');
  title.style.cssText = 'margin:0;font-weight:700;font-size:13.5px;line-height:1.25;';
  title.textContent = item.title;
  wrap.appendChild(title);

  if (item.subtitle) {
    const sub = document.createElement('p');
    sub.style.cssText = 'margin:0;font-size:11.5px;color:#475569;line-height:1.3;';
    sub.textContent = item.subtitle;
    wrap.appendChild(sub);
  }

  if (item.priceLabel || (typeof item.rating === 'number' && item.rating > 0)) {
    const meta = document.createElement('div');
    meta.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;font-weight:700;';
    if (typeof item.rating === 'number' && item.rating > 0) {
      const rate = document.createElement('span');
      rate.textContent = `★ ${item.rating.toFixed(1)}`;
      meta.appendChild(rate);
    }
    if (item.priceLabel) {
      const price = document.createElement('span');
      price.textContent = item.priceLabel;
      meta.appendChild(price);
    }
    wrap.appendChild(meta);
  }

  if (item.href && item.href.startsWith('/')) {
    const link = document.createElement('a');
    link.href = item.href;
    link.textContent = 'View venue';
    link.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;border-radius:8px;background:#0f7640;color:#ffffff;font-size:11.5px;font-weight:700;text-decoration:none;';
    wrap.appendChild(link);
  }

  return wrap;
}

/**
 * Free, zero-API-key vector street map powered by OpenFreeMap.org (MapLibre GL)
 * with automatic OpenStreetMap raster tile fallback. Dynamically imports
 * maplibre-gl so routes without a map incur zero bundle cost.
 */
export function FreeStreetMap({
  markers,
  center,
  zoom = 15,
  styleVariant = 'liberty',
  interactivePin = false,
  onPinMove,
  ariaLabel = 'Interactive street map powered by OpenFreeMap',
  className,
  scrollZoom = false,
}: FreeStreetMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<MapLibreInstance | null>(null);
  const mlRef = React.useRef<MapLibreModule | null>(null);
  const markerObjsRef = React.useRef<MapLibreMarker[]>([]);
  const onPinMoveRef = React.useRef(onPinMove);
  onPinMoveRef.current = onPinMove;

  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const validMarkers = React.useMemo(
    () =>
      markers.filter(
        (m) =>
          isValidLatLng(m.lat, m.lng) &&
          typeof m.lat === 'number' &&
          typeof m.lng === 'number'
      ),
    [markers]
  );

  const initialLngLat: [number, number] = React.useMemo(() => {
    if (center && isValidLatLng(center[0], center[1])) {
      return [center[1], center[0]];
    }
    if (validMarkers[0]) {
      return [validMarkers[0].lng, validMarkers[0].lat];
    }
    return [DEFAULT_INDIA_CENTER[1], DEFAULT_INDIA_CENTER[0]];
  }, [center, validMarkers]);

  React.useEffect(() => {
    let cancelled = false;
    let instance: MapLibreInstance | null = null;
    let fellBackToOsm = styleVariant === 'osm';

    async function boot() {
      if (!containerRef.current) return;
      try {
        const [mlModule] = await Promise.all([
          import('maplibre-gl'),
          // @ts-expect-error CSS side-effect import bundled cleanly by Next.js
          import('maplibre-gl/dist/maplibre-gl.css'),
        ]);
        if (cancelled || !containerRef.current) return;
        const ml = (mlModule as MapLibreModule & { default?: MapLibreModule }).default ?? mlModule;
        mlRef.current = ml;

        instance = new ml.Map({
          container: containerRef.current,
          style: resolveStyle(styleVariant),
          center: initialLngLat,
          zoom: validMarkers.length === 0 && !center ? 4.3 : zoom,
          scrollZoom,
          attributionControl: { compact: true },
        });
        instance.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');

        instance.on('error', () => {
          if (!fellBackToOsm && instance) {
            fellBackToOsm = true;
            instance.setStyle(OSM_RASTER_STYLE);
          }
        });

        instance.on('click', (e) => {
          if (!interactivePin || !onPinMoveRef.current) return;
          const nextLat = Number(e.lngLat.lat.toFixed(6));
          const nextLng = Number(e.lngLat.lng.toFixed(6));
          onPinMoveRef.current({ lat: nextLat, lng: nextLng });
        });

        instance.on('load', () => {
          if (!cancelled) setReady(true);
        });

        mapRef.current = instance;
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void boot();

    return () => {
      cancelled = true;
      markerObjsRef.current.forEach((m) => m.remove());
      markerObjsRef.current = [];
      if (instance) {
        instance.remove();
        instance = null;
      }
      mapRef.current = null;
      setReady(false);
    };
    // Intentionally boot once per container mount; markers and styleVariant sync cleanly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(resolveStyle(styleVariant));
  }, [styleVariant]);

  React.useEffect(() => {
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml) return;

    markerObjsRef.current.forEach((m) => m.remove());
    markerObjsRef.current = [];

    if (validMarkers.length === 0) return;

    validMarkers.forEach((item) => {
      const markerEl = buildPinElement(interactivePin);
      const marker = new ml.Marker({
        element: markerEl,
        draggable: interactivePin,
      })
        .setLngLat([item.lng, item.lat])
        .addTo(map);

      if (interactivePin) {
        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          if (onPinMoveRef.current) {
            onPinMoveRef.current({
              lat: Number(pos.lat.toFixed(6)),
              lng: Number(pos.lng.toFixed(6)),
            });
          }
        });
      } else if (item.title) {
        const popup = new ml.Popup({ offset: 16, closeButton: true }).setDOMContent(
          buildPopupContent(item)
        );
        marker.setPopup(popup);
      }

      markerObjsRef.current.push(marker);
    });

    if (validMarkers.length === 1) {
      map.easeTo({
        center: [validMarkers[0].lng, validMarkers[0].lat],
        zoom: Math.max(zoom, 14),
        duration: 320,
      });
    } else if (validMarkers.length > 1) {
      const bounds = new ml.LngLatBounds();
      validMarkers.forEach((m) => bounds.extend([m.lng, m.lat]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 14, duration: 350 });
    }
  }, [validMarkers, interactivePin, zoom, ready]);

  if (failed) {
    return (
      <div
        role="region"
        aria-label={ariaLabel}
        className={cn(
          'flex h-full min-h-[240px] w-full items-center justify-center rounded-xl bg-muted/60 px-4 text-center',
          className
        )}
      >
        <p className="text-xs text-muted-foreground">
          Interactive map unavailable on this browser. Use the directions link below.
        </p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn('relative h-full w-full overflow-hidden bg-muted/50', className)}
    >
      <div ref={containerRef} className="h-full w-full" />
      {!ready ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-muted/70">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Loading street map…
          </p>
        </div>
      ) : null}
    </div>
  );
}
