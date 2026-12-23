'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Droplets,
  Layers,
  MapPin,
  Menu,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { sportName } from '@/lib/domain';
import { BRAND_CONFIG } from '@/config/brand';
import { VenueSportsStrip } from '@/components/venue/VenueSportsStrip';
import { formatIndianPhone, phoneHref } from '@/components/venue-site/section-props';
import { resolveMapsHref } from '@/lib/maps';
import type { VenueArchetypeDefinition, VenueArchetypeId } from '@/lib/venue-templates/archetypes';
import { contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { cn } from '@/lib/utils';

export interface VenueTemplateNavPage {
  id: string;
  label: string;
  href: string;
}

export interface VenueTemplateOffer {
  title: string;
  description?: string | null;
  badge?: string | null;
}

export interface VenueTemplateReview {
  id: string;
  customerName: string;
  rating: number;
  comment?: string | null;
}

export interface VenueTemplateFaq {
  question: string;
  answer: string;
}

export interface VenueTemplateHours {
  weekday: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

export interface VenueTemplateData {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  locality: string;
  city: string;
  address?: string | null;
  googleMapsUrl?: string | null;
  googleMapsEmbedUrl?: string | null;
  googleMapsDirectionsUrl?: string | null;
  panorama360Url?: string | null;
  lat?: number | null;
  lng?: number | null;
  rating?: number;
  reviewCount?: number;
  parkingInstructions?: string | null;
  cancellationHours?: number;
  refundPercentage?: number;
  rainPolicy?: string | null;
  operatingHours?: VenueTemplateHours[];
  publicPhone?: string | null;
  publicEmail?: string | null;
  logoUrl?: string | null;
  coverImage?: string | null;
  galleryImages: string[];
  sports: string[];
  facilities: string[];
  startingPriceRupees: number;
  weekendPriceRupees?: number;
  courts: {
    id: string;
    name: string;
    description?: string;
    sports: string[];
    durationMinutes: number;
  }[];
  openTime?: string;
  closeTime?: string;
  isVerified: boolean;
  offers: VenueTemplateOffer[];
  reviews: VenueTemplateReview[];
  faq: VenueTemplateFaq[];
  proSpecs?: {
    groundSize?: string;
    roofHeight?: string;
    turfSurface?: string;
  };
  preview?: boolean;
  templateId: VenueArchetypeId;
  accentColor?: string | null;
  venueUrl: string;
  baseHref?: string;
  navPages?: VenueTemplateNavPage[];
  bookingSlot?: React.ReactNode;
}

const ARCHETYPE_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..600&family=Fraunces:ital,opsz,wght@0,9..144,500..700;1,9..144,400..600&family=Inter:wght@400..700&family=JetBrains+Mono:wght@500..700&family=Oswald:wght@500..700&family=Outfit:wght@600..800&family=Plus+Jakarta+Sans:wght@500..800&family=Space+Grotesk:wght@500..700&display=swap';

/**
 * Returns a contrast-safe ink color for text/icons rendered on the template's
 * background/surface. Light pastel accents (e.g. `#c9d9a6`) look great as button
 * fills with dark text, but fail WCAG contrast as text on white surfaces.
 */
export function readableAccentInk(accent: string, mode: 'light' | 'dark'): string {
  const isLightAccent = contrastTextForHex(accent) !== '#FFFFFF';
  if (mode === 'light' && isLightAccent) {
    return '#14533C';
  }
  if (mode === 'dark' && !isLightAccent) {
    return '#4ADE80';
  }
  return accent;
}

export function buildDefaultTemplateNavPages(baseHref = ''): VenueTemplateNavPage[] {
  const base = baseHref.replace(/\/+$/, '');
  if (base === '/demo-website') {
    return [
      { id: 'slots', label: 'Slots', href: `${base || '/'}#slots` },
      { id: 'pricing', label: 'Rates', href: `${base}#pricing` },
      { id: 'contact', label: 'Location', href: `${base}#contact` },
    ];
  }
  return [
    { id: 'home', label: 'Home', href: base || '/' },
    { id: 'courts', label: 'Courts', href: `${base}/courts` },
    { id: 'pricing', label: 'Pricing', href: `${base}/pricing` },
    { id: 'gallery', label: 'Gallery', href: `${base}/gallery` },
    { id: 'location', label: 'Location', href: `${base}/location` },
    { id: 'about', label: 'About', href: `${base}/about` },
  ];
}

export function buildTemplateAutoAbout(data: VenueTemplateData): string {
  const existing = data.description?.trim();
  if (existing) return existing;
  const area = [data.locality, data.city].filter(Boolean).join(', ');
  const sports = data.sports.slice(0, 4).map((s) => sportName(s)).join(', ');
  const facilities = data.facilities.slice(0, 4).join(', ');
  const parts: string[] = [];
  if (sports && area) {
    parts.push(`${data.name} is a dedicated ${sports} venue in ${area} with instant online slot booking.`);
  } else if (area) {
    parts.push(`${data.name} is a local sports turf in ${area} open for daily matches and regular groups.`);
  } else {
    parts.push(`${data.name} offers live slot booking for local sports teams and regular players.`);
  }
  if (facilities) {
    parts.push(`Facilities on site include ${facilities}.`);
  }
  return parts.join(' ');
}

function pickAmenityIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('park')) return Car;
  if (lower.includes('water') || lower.includes('drink') || lower.includes('wash') || lower.includes('restroom') || lower.includes('shower')) {
    return Droplets;
  }
  if (lower.includes('light') || lower.includes('flood') || lower.includes('night')) return Sun;
  if (lower.includes('turf') || lower.includes('fifa') || lower.includes('grass') || lower.includes('surface') || lower.includes('mat')) {
    return Layers;
  }
  return CheckCircle2;
}

export function VenueQuickSpecStrip({
  data,
  archetype,
  accent,
  className,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
  className?: string;
}) {
  const specs = React.useMemo(() => {
    const items: string[] = [];
    if (data.proSpecs?.turfSurface) items.push(data.proSpecs.turfSurface);
    if (data.proSpecs?.groundSize) items.push(data.proSpecs.groundSize);
    for (const f of data.facilities) {
      if (f && !items.some((existing) => existing.toLowerCase() === f.toLowerCase())) {
        items.push(f);
      }
    }
    if (items.length === 0) {
      return ['FIFA Pro Turf', 'Floodlights', 'Parking', 'Drinking Water'];
    }
    return items.slice(0, 6);
  }, [data.facilities, data.proSpecs]);

  const isBrutalist = archetype.id === 'urban-cage';
  const isPill = archetype.id === 'sunset-social' || archetype.id === 'sunday-league';
  const accentInk = readableAccentInk(accent, archetype.mode);

  return (
    <div className={cn('space-y-4', className)}>
      <VenueSportsStrip
        sports={data.sports}
        courts={data.courts}
        bookHref="#book"
        className="w-full"
      />
      <div className="flex flex-wrap items-center gap-2" aria-label="Venue highlights and amenities">
        {specs.map((spec) => {
          const Icon = pickAmenityIcon(spec);
          return (
            <span
              key={spec}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold',
                isBrutalist ? 'border-2 border-[#09090B] bg-white font-bold uppercase' : isPill ? 'rounded-full' : 'rounded-xl',
              )}
              style={{
                borderColor: isBrutalist ? '#09090B' : archetype.border,
                backgroundColor:
                  isBrutalist
                    ? '#FFFFFF'
                    : archetype.mode === 'dark'
                      ? 'rgba(255,255,255,0.05)'
                      : archetype.surface,
                color: archetype.text,
              }}
            >
              <Icon className="size-3.5 shrink-0" style={{ color: accentInk }} aria-hidden />
              {spec}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function VenueCourtCards({
  data,
  archetype,
  accent,
  onSelectCourt,
  selectedCourtId,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
  onSelectCourt?: (courtId: string) => void;
  selectedCourtId?: string;
}) {
  if (data.courts.length === 0) return null;
  const accentFg = contrastTextForHex(accent);
  const accentInk = readableAccentInk(accent, archetype.mode);
  const isBrutalist = archetype.id === 'urban-cage';
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const isSinglePageDemo = base === '/demo-website';

  return (
    <section id="courts-showcase" className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: accentInk }}>
            Pitches &amp; Courts
          </p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl" style={{ fontFamily: archetype.headingFont }}>
            Choose your playing arena
          </h2>
        </div>
        <Link
          href={isSinglePageDemo ? `${base || '/'}#slots` : `${base}/courts`}
          className="inline-flex min-h-10 items-center gap-1 text-xs font-bold hover:underline"
          style={{ color: accentInk }}
        >
          All court specs <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {data.courts.map((court, idx) => {
          const isSelected = selectedCourtId === court.id;
          return (
            <div
              key={court.id}
              className={cn(
                'flex min-w-0 flex-col justify-between border p-4 transition-all sm:p-5',
                isBrutalist && 'border-2 border-[#09090B]',
              )}
              style={{
                backgroundColor: isBrutalist ? '#FFFFFF' : archetype.surface,
                borderColor: isSelected ? accentInk : isBrutalist ? '#09090B' : archetype.border,
                borderRadius: archetype.radius,
                boxShadow: isBrutalist ? '4px 4px 0px #09090B' : isSelected ? `0 0 0 1px ${accentInk}` : undefined,
              }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: accentInk, fontFamily: archetype.monoFont }}
                    >
                      Arena 0{idx + 1}
                    </span>
                    <h3 className="mt-0.5 truncate text-base font-bold" style={{ fontFamily: archetype.headingFont }}>
                      {court.name}
                    </h3>
                  </div>
                  <span
                    className="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                    style={{ borderColor: archetype.border, color: archetype.muted }}
                  >
                    {court.durationMinutes} min
                  </span>
                </div>

                {court.description ? (
                  <p className="mt-2 text-xs leading-5" style={{ color: archetype.muted }}>
                    {court.description}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {court.sports.map((sport) => (
                    <span
                      key={sport}
                      className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        borderColor: archetype.border,
                        backgroundColor: archetype.mode === 'dark' ? 'rgba(255,255,255,0.04)' : archetype.bg,
                        color: archetype.text,
                      }}
                    >
                      {sportName(sport)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: archetype.border }}>
                <span className="text-xs font-bold tabular-nums">
                  From ₹{data.startingPriceRupees}/hr
                </span>
                {onSelectCourt ? (
                  <a
                    href="#book"
                    onClick={(event) => {
                      event.preventDefault();
                      onSelectCourt(court.id);
                      window.dispatchEvent(
                        new CustomEvent('turfly:select-court', { detail: { courtId: court.id } })
                      );
                    }}
                    className="inline-flex min-h-10 items-center gap-1 rounded-full px-3.5 text-xs font-bold transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    Book pitch <ArrowRight className="size-3.5" aria-hidden />
                  </a>
                ) : (
                  <Link
                    href={`${base || '/'}#slots`}
                    className="inline-flex min-h-10 items-center gap-1 rounded-full px-3.5 text-xs font-bold transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    Book pitch <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function VenueExplorePagesStrip({
  data,
  archetype,
  accent,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
}) {
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const isSinglePageDemo = base === '/demo-website';
  const isBrutalist = archetype.id === 'urban-cage';
  const accentInk = readableAccentInk(accent, archetype.mode);
  const cards = [
    {
      id: 'gallery',
      kicker: data.panorama360Url ? 'Photos & 360° Tour' : 'Photo Gallery',
      title: 'Inspect the pitch before you book',
      detail: data.panorama360Url
        ? 'Swipe high-res photos and drag around our interactive 360° pitch view.'
        : 'Browse daylight and floodlight photos of the ground and dugouts.',
      href: isSinglePageDemo ? `${base || '/'}#slots` : `${base}/gallery`,
      icon: Compass,
    },
    {
      id: 'pricing',
      kicker: 'Transparent Rates',
      title: `From ₹${data.startingPriceRupees}/hr · 0% fee`,
      detail: 'Compare weekday, weekend, and floodlight rates plus squad per-player split.',
      href: isSinglePageDemo ? `${base}#pricing` : `${base}/pricing`,
      icon: Zap,
    },
    {
      id: 'location',
      kicker: 'Directions & Parking',
      title: [data.locality, data.city].filter(Boolean).join(', ') || 'Find our turf',
      detail: data.parkingInstructions || 'Open live Google Maps navigation, opening hours, and venue contact.',
      href: isSinglePageDemo ? `${base}#contact` : `${base}/location`,
      icon: MapPin,
    },
  ];

  return (
    <section aria-label="Explore club pages" className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6">
      <div className="grid gap-3.5 md:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.id}
              href={card.href}
              className={cn(
                'group flex flex-col justify-between border p-5 transition-all hover:-translate-y-0.5',
                isBrutalist && 'border-2 border-[#09090B]',
              )}
              style={{
                backgroundColor: isBrutalist ? '#FFFFFF' : archetype.surface,
                borderColor: isBrutalist ? '#09090B' : archetype.border,
                borderRadius: archetype.radius,
                boxShadow: isBrutalist ? '4px 4px 0px #09090B' : undefined,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: accentInk }}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    {card.kicker}
                  </span>
                  <ArrowUpRight className="size-4 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" aria-hidden />
                </div>
                <h3 className="mt-2.5 text-base font-bold" style={{ fontFamily: archetype.headingFont }}>
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5" style={{ color: archetype.muted }}>
                  {card.detail}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold" style={{ color: accentInk }}>
                Open page <ArrowRight className="size-3.5" aria-hidden />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function VenueSubdomainHeader({
  data,
  archetype,
  accent,
  compact = false,
  activePageId = 'home',
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
  compact?: boolean;
  activePageId?: string;
}) {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [logoBroken, setLogoBroken] = React.useState(false);
  const accentFg = contrastTextForHex(accent);
  const accentInk = readableAccentInk(accent, archetype.mode);
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const homeHref = base || '/';
  const telLink = phoneHref(data.publicPhone);
  const directionsHref = resolveMapsHref({
    directions_url: data.googleMapsDirectionsUrl,
    google_maps_url: data.googleMapsUrl,
    lat: data.lat,
    lng: data.lng,
    name: data.name,
    address: data.address,
    city: data.city,
  });

  const navItems = React.useMemo(() => {
    const raw =
      data.navPages && data.navPages.length > 0
        ? data.navPages
        : buildDefaultTemplateNavPages(data.baseHref);
    return raw.slice(0, 6);
  }, [data.navPages, data.baseHref]);

  void compact;

  const headerBg =
    archetype.id === 'urban-cage'
      ? '#FFFFFF'
      : archetype.id === 'pavilion-club'
        ? 'rgba(250, 248, 245, 0.94)'
        : archetype.id === 'sunset-social'
          ? 'rgba(253, 251, 247, 0.94)'
          : archetype.id === 'sunday-league'
            ? 'rgba(245, 242, 235, 0.94)'
            : archetype.mode === 'dark'
              ? 'rgba(9, 13, 22, 0.88)'
              : 'rgba(255, 255, 255, 0.94)';

  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] backdrop-blur-xl',
        archetype.id === 'urban-cage' && 'border-b-2',
      )}
      style={{
        backgroundColor: headerBg,
        borderColor: archetype.border,
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
        <Link href={homeHref} className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {data.logoUrl && !logoBroken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.logoUrl}
              alt=""
              width={36}
              height={36}
              onError={() => setLogoBroken(true)}
              className="size-9 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span
              className={cn(
                'grid size-9 shrink-0 place-items-center text-xs font-bold uppercase',
                archetype.id === 'urban-cage'
                  ? 'border-2 border-[#09090B]'
                  : archetype.id === 'sunset-social' || archetype.id === 'sunday-league'
                    ? 'rounded-full'
                    : 'rounded-lg',
              )}
              style={{
                backgroundColor: accent,
                color: accentFg,
                boxShadow: archetype.id === 'urban-cage' ? '2px 2px 0px #09090B' : undefined,
              }}
            >
              {data.name.trim().slice(0, 2).toUpperCase() || 'BT'}
            </span>
          )}
          <div className="min-w-0">
            <p
              className={cn(
                'truncate text-sm font-bold sm:text-base',
                archetype.id === 'urban-cage' && 'uppercase tracking-wide',
              )}
              style={{ fontFamily: archetype.headingFont, color: archetype.text }}
            >
              {data.name}
            </p>
            <p className="truncate text-[11px]" style={{ color: archetype.muted }}>
              {[data.locality, data.city].filter(Boolean).join(', ')}
            </p>
          </div>
        </Link>

        <nav aria-label="Venue pages" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = item.id === activePageId;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                  active ? 'font-bold' : 'hover:opacity-80',
                )}
                style={{
                  color: active ? accentFg : archetype.muted,
                  backgroundColor: active ? accent : 'transparent',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {telLink ? (
            <a
              href={telLink}
              aria-label={`Call ${data.name}`}
              className="grid size-11 shrink-0 place-items-center rounded-xl border transition-opacity hover:opacity-80"
              style={{ borderColor: archetype.border, color: archetype.text }}
            >
              <Phone className="size-4" aria-hidden />
            </a>
          ) : null}

          <Link
            href={`${base || '/'}#slots`}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap px-3.5 text-xs font-bold transition-transform active:scale-[0.98] sm:px-4',
              archetype.id === 'urban-cage'
                ? 'border-2 border-[#09090B] uppercase tracking-wider'
                : 'rounded-full',
            )}
            style={{
              backgroundColor: accent,
              color: accentFg,
              boxShadow: archetype.id === 'urban-cage' ? '3px 3px 0px #09090B' : undefined,
            }}
          >
            Book slot
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close club menu' : 'Open club menu'}
            className="grid size-11 shrink-0 place-items-center rounded-xl border md:hidden"
            style={{ borderColor: archetype.border, color: archetype.text }}
          >
            {menuOpen ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          </button>
        </div>
      </div>

      {/* Multi-page Mobile Club Drawer */}
      {menuOpen ? (
        <div
          className="border-t px-3.5 py-3 md:hidden"
          style={{
            borderColor: archetype.border,
            backgroundColor: archetype.mode === 'dark' ? '#0B111E' : archetype.bg,
          }}
        >
          <nav aria-label="Mobile venue pages" className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const active = item.id === activePageId;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center justify-between rounded-xl border px-3 text-xs font-bold"
                  style={{
                    borderColor: active ? accentInk : archetype.border,
                    backgroundColor: active
                      ? accent
                      : archetype.mode === 'dark'
                        ? 'rgba(255,255,255,0.04)'
                        : '#FFFFFF',
                    color: active ? accentFg : archetype.text,
                  }}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="size-3.5 opacity-60" aria-hidden />
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: archetype.border }}>
            {directionsHref ? (
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold"
                style={{ borderColor: archetype.border, color: archetype.text }}
              >
                <Navigation className="size-3.5" style={{ color: accent }} aria-hidden />
                Directions
              </a>
            ) : null}
            <Link
              href={`${base}/policies`}
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-xs font-bold"
              style={{ borderColor: archetype.border, color: archetype.muted }}
            >
              Rules &amp; Policies
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function VenueOptionalSections({
  data,
  archetype,
  accent,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
}) {
  return (
    <>
      {data.offers.length > 0 ? (
        <section id="offers" className="mx-auto max-w-6xl px-3.5 py-8 sm:px-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>
            Club Deals
          </p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl" style={{ fontFamily: archetype.headingFont }}>
            Current offers
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.offers.map((offer) => (
              <div
                key={offer.title}
                className="border p-4"
                style={{
                  backgroundColor: archetype.surface,
                  borderColor: archetype.border,
                  borderRadius: archetype.radius,
                }}
              >
                {offer.badge ? (
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase"
                    style={{ backgroundColor: accent, color: contrastTextForHex(accent) }}
                  >
                    {offer.badge}
                  </span>
                ) : null}
                <p className="mt-2 text-sm font-bold">{offer.title}</p>
                {offer.description ? (
                  <p className="mt-1 text-xs leading-5" style={{ color: archetype.muted }}>
                    {offer.description}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {BRAND_CONFIG.showPublicRatings && data.reviews.length > 0 ? (
        <section id="reviews" className="mx-auto max-w-6xl px-3.5 py-8 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>
                Verified Match Feedback
              </p>
              <h2 className="mt-1 text-xl font-bold sm:text-2xl" style={{ fontFamily: archetype.headingFont }}>
                Player reviews
              </h2>
            </div>
            {Number(data.rating || 0) > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold" style={{ borderColor: archetype.border }}>
                <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                {Number(data.rating).toFixed(1)} average ({data.reviewCount || data.reviews.length} reviews)
              </span>
            ) : null}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.reviews.slice(0, 6).map((review) => (
              <article
                key={review.id}
                className="border p-4"
                style={{
                  backgroundColor: archetype.surface,
                  borderColor: archetype.border,
                  borderRadius: archetype.radius,
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{review.customerName}</span>
                  <span className="inline-flex items-center gap-1" style={{ color: accent }}>
                    <Star className="size-3 fill-current" aria-hidden />
                    {review.rating.toFixed(1)}
                  </span>
                </div>
                {review.comment ? (
                  <p className="mt-2 text-xs leading-5" style={{ color: archetype.muted }}>
                    {review.comment}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {data.faq.length > 0 ? (
        <section id="faq" className="mx-auto max-w-6xl px-3.5 py-8 sm:px-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>
            Before You Play
          </p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl" style={{ fontFamily: archetype.headingFont }}>
            Frequently asked questions
          </h2>
          <div
            className="mt-4 divide-y border px-4"
            style={{
              backgroundColor: archetype.surface,
              borderColor: archetype.border,
              borderRadius: archetype.radius,
            }}
          >
            {data.faq.map((item, idx) => (
              <details key={item.question} className="py-3.5" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                </summary>
                <p className="mt-2 text-xs leading-6" style={{ color: archetype.muted }}>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

function VenueInstantQrBlock({ url, venueName, accent }: { url: string; venueName: string; accent: string }) {
  const [dataUrl, setDataUrl] = React.useState<string>('');

  React.useEffect(() => {
    let active = true;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(url, {
          width: 144,
          margin: 1,
          color: { dark: '#0B131E', light: '#FFFFFF' },
        })
      )
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);

  if (!dataUrl) return null;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-current/10 bg-white/95 p-2.5 text-[#0F172A]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={`Scan to book ${venueName}`}
        width={64}
        height={64}
        className="size-16 shrink-0 rounded-lg border border-black/10"
      />
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
          Walk-in QR Booking
        </p>
        <p className="mt-0.5 text-[11px] leading-4 text-[#475569]">
          Scan at the counter to pick a live slot and pay directly.
        </p>
      </div>
    </div>
  );
}

export function VenueSubdomainFooter({
  data,
  archetype,
  accent,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
}) {
  const formattedPhone = formatIndianPhone(data.publicPhone);
  const tel = phoneHref(data.publicPhone);
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const footerLinks =
    data.navPages && data.navPages.length > 0 ? data.navPages : buildDefaultTemplateNavPages(data.baseHref);
  const directionsHref = resolveMapsHref({
    directions_url: data.googleMapsDirectionsUrl,
    google_maps_url: data.googleMapsUrl,
    lat: data.lat,
    lng: data.lng,
    name: data.name,
    address: data.address,
    city: data.city,
  });

  return (
    <footer
      id="contact"
      className="mt-10 border-t pt-10 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-12"
      style={{ borderColor: archetype.border, backgroundColor: archetype.surface }}
    >
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Column 1: Brand & Address */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-bold" style={{ fontFamily: archetype.headingFont }}>
                {data.name}
              </p>
              {data.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: accent, color: contrastTextForHex(accent) }}
                >
                  <ShieldCheck className="size-3" aria-hidden /> Verified Venue
                </span>
              ) : null}
            </div>
            <p className="text-xs leading-5" style={{ color: archetype.muted }}>
              {data.tagline || buildTemplateAutoAbout(data).slice(0, 140)}
            </p>
            <p className="flex items-start gap-1.5 text-xs" style={{ color: archetype.muted }}>
              <MapPin className="mt-0.5 size-3.5 shrink-0" style={{ color: accent }} aria-hidden />
              <span>{[data.address, data.locality, data.city].filter(Boolean).join(', ')}</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {formattedPhone && tel ? (
                <a
                  href={tel}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold hover:opacity-85"
                  style={{ borderColor: archetype.border }}
                >
                  <Phone className="size-3.5" style={{ color: accent }} aria-hidden />
                  {formattedPhone}
                </a>
              ) : null}
              {directionsHref ? (
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold hover:opacity-85"
                  style={{ borderColor: archetype.border }}
                >
                  <Navigation className="size-3.5" style={{ color: accent }} aria-hidden />
                  Navigate
                </a>
              ) : null}
            </div>
          </div>

          {/* Column 2: Club Navigation */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>
              Club Pages
            </p>
            <nav aria-label="Footer venue pages" className="mt-3 grid grid-cols-2 gap-2">
              {footerLinks.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="inline-flex min-h-9 items-center text-xs font-semibold hover:underline"
                  style={{ color: archetype.muted }}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href={`${base}/policies`}
                className="inline-flex min-h-9 items-center text-xs font-semibold hover:underline"
                style={{ color: archetype.muted }}
              >
                Policies &amp; Rules
              </Link>
              <Link
                href={`${base || '/'}#slots`}
                className="inline-flex min-h-9 items-center text-xs font-bold hover:underline"
                style={{ color: accent }}
              >
                Live Booking
              </Link>
            </nav>
          </div>

          {/* Column 3: Direct Booking Hours & Badge */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>
              Direct Booking Promise
            </p>
            <div
              className="border p-3.5 text-xs"
              style={{
                borderColor: archetype.border,
                borderRadius: archetype.radius,
                backgroundColor: archetype.mode === 'dark' ? 'rgba(255,255,255,0.03)' : archetype.bg,
              }}
            >
              <p className="flex items-center gap-1.5 font-bold">
                <Clock className="size-3.5" style={{ color: accent }} aria-hidden />
                Open daily {data.openTime?.slice(0, 5) || '06:00'} to {data.closeTime?.slice(0, 5) || '23:00'} IST
              </p>
              <p className="mt-1.5 text-[11px] leading-5" style={{ color: archetype.muted }}>
                5-minute UPI slot holds, zero BookTurfly platform commission, and instant match pass confirmation.
              </p>
            </div>
            <VenueInstantQrBlock url={data.venueUrl} venueName={data.name} accent={accent} />
            <Link
              href="https://bookturfly.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-bold"
              style={{ borderColor: archetype.border, color: archetype.muted }}
            >
              <Sparkles className="size-3.5" style={{ color: accent }} aria-hidden />
              Powered by BookTurfly <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function TemplateStickySlotBar({
  selectedTime,
  priceRupees,
  accent,
  href = '#slots',
}: {
  selectedTime: string | null;
  priceRupees: number;
  accent: string;
  href?: string;
}) {
  if (!selectedTime) return null;
  const accentFg = contrastTextForHex(accent);
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-[#09120E]/90 px-4 pt-3 text-white shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.45)] backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold uppercase tracking-wider text-white/70">
            1 Slot · {selectedTime}
          </p>
          <p className="text-base font-bold tabular-nums text-white">
            ₹{priceRupees}{' '}
            <span className="text-xs font-medium text-white/70">
              (₹{Math.ceil(priceRupees / 10)}/head)
            </span>
          </p>
        </div>
        <a
          href={href}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl px-5 text-xs font-bold shadow-sm transition-transform active:scale-[0.98]"
          style={{ backgroundColor: accent, color: accentFg }}
        >
          Lock Slot <ArrowRight className="size-4" aria-hidden />
        </a>
      </div>
    </div>
  );
}

export function VenueTemplateShell({
  data,
  archetype,
  activePageId,
  children,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  activePageId?: string;
  children: React.ReactNode;
}) {
  const accent = data.accentColor || archetype.defaultAccent;
  return (
    <div
      style={
        {
          '--venue-accent': accent,
          backgroundColor: archetype.bg,
          color: archetype.text,
          fontFamily: archetype.bodyFont,
        } as React.CSSProperties
      }
      className="flex min-h-dvh flex-col overflow-x-clip"
    >
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={ARCHETYPE_FONT_HREF} />
      <VenueSubdomainHeader
        data={data}
        archetype={archetype}
        accent={accent}
        activePageId={activePageId}
      />
      <div className="flex-1">{children}</div>
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
