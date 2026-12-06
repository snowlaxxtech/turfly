'use client';

import * as React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Zap,
} from 'lucide-react';
import { buildFreeGoogleMapsEmbedUrl } from '@/lib/url-safety';
import { resolveMapsHref } from '@/lib/maps';
import type { VenueArchetypeDefinition } from '@/lib/venue-templates/archetypes';
import { contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { cn } from '@/lib/utils';
import type { VenueTemplateData } from './TemplateChrome';
import { Panorama360Viewer } from './Panorama360Viewer';

type MediaTab = 'photos' | 'tour360' | 'map';

export function resolveLiveVenueStatus(openTime?: string, closeTime?: string): {
  isOpen: boolean;
  isFloodlightsOn: boolean;
  label: string;
} {
  try {
    const nowParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const hour = Number(nowParts.find((p) => p.type === 'hour')?.value ?? '19');
    const minute = Number(nowParts.find((p) => p.type === 'minute')?.value ?? '0');
    const nowMinutes = hour * 60 + minute;

    const parseTime = (value: string | undefined, fallback: number) => {
      if (!value) return fallback;
      const [h, m] = value.split(':').map(Number);
      if (!Number.isFinite(h)) return fallback;
      return h * 60 + (Number.isFinite(m) ? m : 0);
    };

    const openMin = parseTime(openTime, 6 * 60);
    const closeMin = parseTime(closeTime, 23 * 60);
    const crossesMidnight = closeMin <= openMin;
    const isOpen = crossesMidnight
      ? nowMinutes >= openMin || nowMinutes < closeMin
      : nowMinutes >= openMin && nowMinutes < closeMin;
    const isFloodlightsOn = isOpen && (hour >= 18 || hour < 6);

    if (isFloodlightsOn) {
      return { isOpen: true, isFloodlightsOn: true, label: 'Open Now · Floodlights ON' };
    }
    if (isOpen) {
      return { isOpen: true, isFloodlightsOn: false, label: 'Open Now · Live Slots' };
    }
    return {
      isOpen: false,
      isFloodlightsOn: false,
      label: openTime ? `Opens at ${openTime.slice(0, 5)}` : 'Pre-Book Open 24/7',
    };
  } catch {
    return { isOpen: true, isFloodlightsOn: false, label: 'Live Instant Booking' };
  }
}

export function VenueMediaShowcase({
  data,
  archetype,
  accent,
  heightClass = 'min-h-[300px] sm:min-h-[390px]',
  defaultTab = 'photos',
  showOverlayHeader = true,
  className,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
  heightClass?: string;
  defaultTab?: MediaTab;
  showOverlayHeader?: boolean;
  className?: string;
}) {
  const photos = React.useMemo(() => {
    const unique: string[] = [];
    for (const candidate of [data.coverImage, ...data.galleryImages]) {
      if (candidate && !unique.includes(candidate)) unique.push(candidate);
    }
    return unique;
  }, [data.coverImage, data.galleryImages]);

  const has360 = Boolean(data.panorama360Url);
  const mapEmbedUrl = React.useMemo(
    () =>
      buildFreeGoogleMapsEmbedUrl({
        embedUrl: data.googleMapsEmbedUrl,
        lat: data.lat,
        lng: data.lng,
        query: [data.name, data.address, data.locality, data.city].filter(Boolean).join(', '),
      }),
    [data.googleMapsEmbedUrl, data.lat, data.lng, data.name, data.address, data.locality, data.city],
  );
  const directionsHref = React.useMemo(
    () =>
      resolveMapsHref({
        directions_url: data.googleMapsDirectionsUrl,
        google_maps_url: data.googleMapsUrl,
        lat: data.lat,
        lng: data.lng,
        name: data.name,
        address: data.address,
        city: data.city,
      }),
    [data.googleMapsDirectionsUrl, data.googleMapsUrl, data.lat, data.lng, data.name, data.address, data.city],
  );

  const initialTab: MediaTab =
    defaultTab === 'tour360' && has360
      ? 'tour360'
      : defaultTab === 'map' && mapEmbedUrl
        ? 'map'
        : 'photos';

  const [tab, setTab] = React.useState<MediaTab>(initialTab);
  const [photoIdx, setPhotoIdx] = React.useState(0);
  const [liveStatus, setLiveStatus] = React.useState(() => ({
    isOpen: true,
    isFloodlightsOn: false,
    label: 'Open Now · Live Slots',
  }));

  React.useEffect(() => {
    setLiveStatus(resolveLiveVenueStatus(data.openTime, data.closeTime));
  }, [data.openTime, data.closeTime]);

  const accentFg = contrastTextForHex(accent);
  const isBrutalist = archetype.id === 'urban-cage';
  const currentPhoto = photos[photoIdx] || photos[0] || null;
  const rating = Number(data.rating || 0);
  const reviewCount = Number(data.reviewCount || 0);

  const stepPhoto = (delta: number) => {
    if (photos.length <= 1) return;
    setPhotoIdx((prev) => (prev + delta + photos.length) % photos.length);
  };

  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden border',
        isBrutalist && 'border-2 border-[#09090B]',
        className,
      )}
      style={{
        borderColor: isBrutalist ? '#09090B' : archetype.border,
        borderRadius: archetype.radius,
        boxShadow: isBrutalist ? '4px 4px 0px #09090B' : undefined,
        backgroundColor: archetype.mode === 'dark' ? '#0B131E' : '#101815',
      }}
    >
      {/* Top Floating Stadium Switcher & Status Pills */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        <div
          role="tablist"
          aria-label="Venue media views"
          className="pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-black/70 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'photos'}
            onClick={() => setTab('photos')}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-all',
              tab === 'photos' ? 'shadow-xs' : 'text-white/80 hover:text-white',
            )}
            style={tab === 'photos' ? { backgroundColor: accent, color: accentFg } : undefined}
          >
            <Camera className="size-3.5" aria-hidden />
            Photos{photos.length > 1 ? ` (${photos.length})` : ''}
          </button>

          {has360 ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'tour360'}
              onClick={() => setTab('tour360')}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-all',
                tab === 'tour360' ? 'shadow-xs' : 'text-white/80 hover:text-white',
              )}
              style={tab === 'tour360' ? { backgroundColor: accent, color: accentFg } : undefined}
            >
              <Compass className="size-3.5" aria-hidden />
              360° View
            </button>
          ) : null}

          {mapEmbedUrl ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'map'}
              onClick={() => setTab('map')}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-all',
                tab === 'map' ? 'shadow-xs' : 'text-white/80 hover:text-white',
              )}
              style={tab === 'map' ? { backgroundColor: accent, color: accentFg } : undefined}
            >
              <MapPin className="size-3.5" aria-hidden />
              Map
            </button>
          ) : null}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {rating > 0 ? (
            <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-black/70 px-2.5 text-[11px] font-bold text-white backdrop-blur-md">
              <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
              <span className="tabular-nums">{rating.toFixed(1)}</span>
              {reviewCount > 0 ? (
                <span className="font-normal text-white/75">({reviewCount})</span>
              ) : null}
            </span>
          ) : null}

          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: liveStatus.isOpen ? '#22C55E' : '#F59E0B',
                boxShadow: liveStatus.isOpen ? '0 0 8px #22C55E' : undefined,
              }}
              aria-hidden
            />
            {liveStatus.label}
          </span>
        </div>
      </div>

      {/* Main Stage */}
      <div className={cn('relative w-full flex-1', heightClass)}>
        {tab === 'photos' ? (
          <>
            {currentPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentPhoto}
                alt={`${data.name} view ${photoIdx + 1}`}
                loading={photoIdx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
              />
            ) : (
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 82% 18%, ${accent}40, transparent 48%), linear-gradient(145deg, #06130E 0%, #0E231A 55%, #07120E 100%)`,
                }}
              />
            )}

            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/35"
            />

            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label="Previous venue photo"
                  className="absolute left-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80"
                >
                  <ChevronLeft className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
                  aria-label="Next venue photo"
                  className="absolute right-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80"
                >
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              </>
            ) : null}

            {showOverlayHeader ? (
              <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col justify-end p-4 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  {data.isVerified ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: accent, color: accentFg }}
                    >
                      <ShieldCheck className="size-3" aria-hidden /> Verified Turf
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/55 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                    <Zap className="size-3" style={{ color: accent }} aria-hidden />
                    From ₹{data.startingPriceRupees}/hr · 0% fee
                  </span>
                </div>
                <p
                  className="mt-2 text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl"
                  style={{ fontFamily: archetype.headingFont }}
                >
                  {data.name}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" style={{ color: accent }} aria-hidden />
                    {[data.locality, data.city].filter(Boolean).join(', ')}
                  </span>
                  {photos.length > 1 ? (
                    <span className="font-mono text-[10px] uppercase tracking-wider text-white/65">
                      Photo {photoIdx + 1} / {photos.length}
                    </span>
                  ) : null}
                </p>
              </div>
            ) : null}
          </>
        ) : null}

        {tab === 'tour360' && data.panorama360Url ? (
          <div className="absolute inset-0 pt-14">
            <Panorama360Viewer
              src={data.panorama360Url}
              venueName={data.name}
              accent={accent}
            />
          </div>
        ) : null}

        {tab === 'map' && mapEmbedUrl ? (
          <div className="absolute inset-0 flex flex-col bg-[#0A1310] pt-14">
            <iframe
              src={mapEmbedUrl}
              title={`Map location for ${data.name}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full flex-1 border-0"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/85 px-3.5 py-2.5 text-white backdrop-blur-md">
              <p className="min-w-0 flex-1 truncate text-xs text-white/80">
                {[data.address, data.locality, data.city].filter(Boolean).join(', ')}
              </p>
              {directionsHref ? (
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <Navigation className="size-3.5" aria-hidden />
                  Navigate to Turf
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Lazy Thumbnail Rail when >1 photo */}
      {tab === 'photos' && photos.length > 1 ? (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-white/10 bg-black/80 px-3 py-2">
          {photos.map((src, idx) => (
            <button
              key={src + idx}
              type="button"
              onClick={() => setPhotoIdx(idx)}
              aria-label={`Show photo ${idx + 1}`}
              className={cn(
                'relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all',
                idx === photoIdx ? 'opacity-100' : 'border-transparent opacity-60 hover:opacity-95',
              )}
              style={{ borderColor: idx === photoIdx ? accent : 'transparent' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
