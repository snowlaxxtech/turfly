'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { trackHomeEvent } from '@/components/home/HomeTrackers';
import { formatInr } from '@/lib/site-config';
import { cn } from '@/lib/utils';
import { formatVenueSubdomain, MAX_TURF_NAME_LENGTH } from '@/lib/venues/subdomain-slug';

type SportCategoryId = 'football' | 'cricket' | 'pickleball' | 'badminton';
type TemplateStyleId = 'daylight' | 'floodlight' | 'minimal' | 'heritage';

interface PreviewSlot {
  id: string;
  time: string;
  court: string;
  meta: string;
  price: number;
}

const SPORT_CATEGORIES: Record<
  SportCategoryId,
  {
    label: string;
    shortTag: string;
    slots: PreviewSlot[];
  }
> = {
  football: {
    label: '5v5 / 7v7 Football',
    shortTag: 'DIRECT UPI TURF',
    slots: [
      { id: 'fb-1', time: '7:00 PM - 8:00 PM', court: 'Pitch A · 5v5 Floodlit', meta: 'Instant confirmation', price: 1400 },
      { id: 'fb-2', time: '8:00 PM - 9:00 PM', court: 'Main Arena · 7v7 Turf', meta: 'Prime evening slot', price: 1800 },
      { id: 'fb-3', time: '9:00 PM - 10:00 PM', court: 'Pitch B · 5v5 Turf', meta: 'Free drinking water', price: 1300 },
    ],
  },
  cricket: {
    label: 'Box Cricket',
    shortTag: 'DIRECT UPI BOX ARENA',
    slots: [
      { id: 'cr-1', time: '7:00 PM - 8:00 PM', court: 'Box 01 · 30ft High Net', meta: 'Stumps & balls included', price: 1600 },
      { id: 'cr-2', time: '8:00 PM - 9:00 PM', court: 'Box 02 · Match Pitch', meta: 'Prime evening slot', price: 1900 },
      { id: 'cr-3', time: '9:30 PM - 10:30 PM', court: 'Box 01 · Night Session', meta: 'Floodlights included', price: 1500 },
    ],
  },
  pickleball: {
    label: 'Pickleball & Padel',
    shortTag: 'DIRECT UPI COURTS',
    slots: [
      { id: 'pb-1', time: '6:00 PM - 7:00 PM', court: 'Court 1 · Cushioned Acrylic', meta: 'Paddles available', price: 700 },
      { id: 'pb-2', time: '7:00 PM - 8:00 PM', court: 'Court 2 · Outdoor Floodlit', meta: 'Doubles ready', price: 850 },
      { id: 'pb-3', time: '8:00 PM - 9:00 PM', court: 'Padel Glass Court 01', meta: 'Prime evening slot', price: 1200 },
    ],
  },
  badminton: {
    label: 'Badminton & Multi-Sport',
    shortTag: 'DIRECT UPI CLUB',
    slots: [
      { id: 'bd-1', time: '6:00 PM - 7:00 PM', court: 'Court 03 · Yonex Pro Mat', meta: 'Non-marking shoes', price: 500 },
      { id: 'bd-2', time: '7:00 PM - 8:00 PM', court: 'Court 01 · Wooden Sprung', meta: 'Prime evening slot', price: 650 },
      { id: 'bd-3', time: '8:00 PM - 9:00 PM', court: 'Multi-Sport Half Court', meta: 'LED glare-free', price: 900 },
    ],
  },
};

const TEMPLATE_STYLES: Record<
  TemplateStyleId,
  {
    name: string;
    swatch: string;
    frameBg: string;
    topBarBg: string;
    headerText: string;
    mutedText: string;
    bannerBg: string;
    bannerBorder: string;
    bannerTagBg: string;
    bannerTagText: string;
    cardBg: string;
    cardBorder: string;
    iconBg: string;
    iconText: string;
    ctaBg: string;
    ctaText: string;
    badgeBg: string;
    badgeText: string;
    titleClass: string;
  }
> = {
  daylight: {
    name: 'Matchday Light',
    swatch: '#137737',
    frameBg: 'bg-white',
    topBarBg: 'bg-[#F8FAFC] border-slate-200',
    headerText: 'text-[#0F172A]',
    mutedText: 'text-slate-500',
    bannerBg: 'bg-[#ECFDF3]',
    bannerBorder: 'border-[#137737]/20',
    bannerTagBg: 'bg-white',
    bannerTagText: 'text-[#137737]',
    cardBg: 'bg-white',
    cardBorder: 'border-slate-200',
    iconBg: 'bg-[#ECFDF3]',
    iconText: 'text-[#137737]',
    ctaBg: 'bg-[#137737] hover:bg-[#0F612D]',
    ctaText: 'text-white',
    badgeBg: 'bg-[#ECFDF3] border-[#137737]/25',
    badgeText: 'text-[#137737]',
    titleClass: 'font-display font-semibold',
  },
  floodlight: {
    name: 'Stadium Night',
    swatch: '#0F172A',
    frameBg: 'bg-[#0A101B]',
    topBarBg: 'bg-[#121B2D] border-white/10',
    headerText: 'text-slate-50',
    mutedText: 'text-slate-400',
    bannerBg: 'bg-[#121B2D]',
    bannerBorder: 'border-white/10',
    bannerTagBg: 'bg-[#19263E]',
    bannerTagText: 'text-[#4ADE80]',
    cardBg: 'bg-[#121B2D]',
    cardBorder: 'border-white/10',
    iconBg: 'bg-white/10',
    iconText: 'text-[#4ADE80]',
    ctaBg: 'bg-[#16A34A] hover:bg-[#15803D]',
    ctaText: 'text-white',
    badgeBg: 'bg-[#132A1F] border-[#24C760]/40',
    badgeText: 'text-[#4ADE80]',
    titleClass: 'font-display font-semibold',
  },
  minimal: {
    name: 'Clean Minimal',
    swatch: '#18181B',
    frameBg: 'bg-white',
    topBarBg: 'bg-[#F8F8F7] border-zinc-200',
    headerText: 'text-zinc-950',
    mutedText: 'text-zinc-500',
    bannerBg: 'bg-zinc-50',
    bannerBorder: 'border-zinc-200',
    bannerTagBg: 'bg-white border border-zinc-200',
    bannerTagText: 'text-zinc-800',
    cardBg: 'bg-white',
    cardBorder: 'border-zinc-200',
    iconBg: 'bg-zinc-100',
    iconText: 'text-zinc-900',
    ctaBg: 'bg-zinc-950 hover:bg-zinc-800',
    ctaText: 'text-white',
    badgeBg: 'bg-zinc-100 border-zinc-200',
    badgeText: 'text-zinc-800',
    titleClass: 'font-display font-semibold tracking-tight',
  },
  heritage: {
    name: 'Warm Club',
    swatch: '#7A462B',
    frameBg: 'bg-[#FAF6EE]',
    topBarBg: 'bg-[#F3ECE0] border-[#4A3525]/12',
    headerText: 'text-[#231B15]',
    mutedText: 'text-[#6A5A4D]',
    bannerBg: 'bg-[#F1E8D9]',
    bannerBorder: 'border-[#7A462B]/20',
    bannerTagBg: 'bg-[#FAF6EE]',
    bannerTagText: 'text-[#7A462B]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#4A3525]/12',
    iconBg: 'bg-[#F4ECE0]',
    iconText: 'text-[#7A462B]',
    ctaBg: 'bg-[#1D533C] hover:bg-[#16422F]',
    ctaText: 'text-white',
    badgeBg: 'bg-[#EBF4EE] border-[#1D533C]/20',
    badgeText: 'text-[#1D533C]',
    titleClass: 'font-serif italic font-normal',
  },
};

const SPORT_KEYS: SportCategoryId[] = ['football', 'cricket', 'pickleball', 'badminton'];
const STYLE_KEYS: TemplateStyleId[] = ['daylight', 'floodlight', 'minimal', 'heritage'];

function getInitials(raw: string): string {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || 'GT').toUpperCase();
}

export function LiveTurfSitePreview() {
  const [turfName, setTurfName] = React.useState('Greenlane Turf');
  const [sport, setSport] = React.useState<SportCategoryId>('football');
  const [styleId, setStyleId] = React.useState<TemplateStyleId>('daylight');
  const [heldSlot, setHeldSlot] = React.useState<PreviewSlot | null>(null);

  const displayName = turfName.trim() || 'Greenlane Turf';
  const subdomain = formatVenueSubdomain(displayName, 'greenlane-turf');
  const initials = getInitials(displayName);
  const activeSport = SPORT_CATEGORIES[sport];
  const theme = TEMPLATE_STYLES[styleId];

  const signupHref = `/owner/signup?venue=${encodeURIComponent(displayName)}&sport=${encodeURIComponent(sport)}&style=${encodeURIComponent(styleId)}`;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12">
      {/* Left: Personalize your turf website controls */}
      <div className="min-w-0 rounded-3xl border border-border bg-secondary/45 p-4 shadow-sm min-[375px]:p-5 sm:p-8">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="preview-turf-name"
              className="block text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
            >
              1. Enter your turf name
            </label>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {turfName.length}/{MAX_TURF_NAME_LENGTH}
            </span>
          </div>
          <input
            id="preview-turf-name"
            type="text"
            value={turfName}
            maxLength={MAX_TURF_NAME_LENGTH}
            onChange={(event) => {
              setTurfName(event.target.value);
              setHeldSlot(null);
            }}
            placeholder="e.g. Royal Arena Football & Box Cricket"
            className="mt-2.5 h-12 w-full rounded-xl border border-input bg-card px-4 text-base font-medium text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
          />
          <p className="mt-2 break-all text-xs text-muted-foreground">
            Your link:{' '}
            <span className="font-mono font-semibold text-primary">{subdomain}</span>
          </p>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            2. Select your primary sport
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:gap-2.5">
            {SPORT_KEYS.map((key) => {
              const active = sport === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSport(key);
                    setHeldSlot(null);
                  }}
                  className={cn(
                    'min-h-12 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-[13px]',
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'border-border bg-card text-foreground hover:border-primary/45'
                  )}
                >
                  {SPORT_CATEGORIES[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              3. Pick a template style
            </p>
            <Link
              href="/demo-website"
              onClick={() => trackHomeEvent('demo_website_opened', 'preview_studio_link')}
              className="text-xs font-semibold text-primary hover:underline"
            >
              See all 8 themes
            </Link>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STYLE_KEYS.map((key) => {
              const option = TEMPLATE_STYLES[key];
              const active = styleId === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStyleId(key)}
                  className={cn(
                    'flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    active
                      ? 'border-primary bg-card text-foreground ring-1 ring-primary/25'
                      : 'border-border bg-card/70 text-muted-foreground hover:border-foreground/25 hover:text-foreground'
                  )}
                >
                  <span
                    className="size-3 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: option.swatch }}
                    aria-hidden
                  />
                  <span className="truncate">{option.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Plain 3-point summary box */}
        <ul className="mt-6 space-y-2 rounded-2xl border border-primary/20 bg-primary/[0.07] p-4 text-xs font-medium text-foreground sm:text-[13px]">
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 break-words">
              Included booking address:{' '}
              <span className="break-all font-mono text-xs font-semibold text-primary">{subdomain}</span>
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>Players pay online via UPI or pay at your venue counter</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>No app download needed - works smoothly on iOS and Android browsers</span>
          </li>
        </ul>

        <Link
          href={signupHref}
          onClick={() => trackHomeEvent('cta_get_turf_online', 'live_preview_cta')}
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span className="truncate">Launch &ldquo;{displayName}&rdquo;</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
      </div>

      {/* Right: Crisp Mobile Phone Live Preview */}
      <div className="mx-auto w-full min-w-0 max-w-[420px]">
        <div
          className={cn(
            'overflow-hidden rounded-[26px] border border-border shadow-xl transition-colors duration-200',
            theme.frameBg
          )}
        >
          {/* Live Preview Top Status Strip */}
          <div
            className={cn(
              'flex items-center justify-between gap-2 border-b px-3.5 py-3 text-[11px] font-semibold min-[375px]:px-5',
              theme.topBarBg
            )}
          >
            <span className={cn('inline-flex shrink-0 items-center gap-1.5', theme.mutedText)}>
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
              Live Preview
            </span>
            <span
              title={subdomain}
              className="min-w-0 truncate font-mono text-[10px] font-bold tracking-tight text-primary"
            >
              {subdomain}
            </span>
          </div>

          <div className="p-3.5 min-[375px]:p-4 sm:p-5">
            {/* Venue Header Row */}
            <div className="flex items-center justify-between gap-2.5 pb-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold tracking-wide',
                    theme.ctaBg,
                    theme.ctaText
                  )}
                >
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className={cn('truncate text-sm font-bold', theme.headerText)}>
                    {displayName}
                  </p>
                  <p className={cn('truncate text-[11px]', theme.mutedText)}>
                    {activeSport.label} · Open until 11:30 PM
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                  theme.badgeBg,
                  theme.badgeText
                )}
              >
                <ShieldCheck className="size-3" aria-hidden /> Verified
              </span>
            </div>

            {/* Welcome Banner Card */}
            <div
              className={cn(
                'rounded-2xl border px-3.5 py-4 text-center transition-colors duration-200 sm:px-4 sm:py-5',
                theme.bannerBg,
                theme.bannerBorder
              )}
            >
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em]',
                  theme.bannerTagBg,
                  theme.bannerTagText
                )}
              >
                <Zap className="size-3" aria-hidden /> {activeSport.shortTag}
              </span>
              <h3 className={cn('mt-3 break-words text-lg leading-snug sm:text-xl', theme.titleClass, theme.headerText)}>
                Welcome to {displayName}
              </h3>
              <p className={cn('mt-1.5 text-xs leading-5', theme.mutedText)}>
                Reserve live slots and pay via GPay, PhonePe, Paytm or at the venue.
              </p>
            </div>

            {/* Interactive Slot List OR Instant Hold Confirmation */}
            {heldSlot ? (
              <div
                className={cn(
                  'mt-4 rounded-2xl border p-4 transition-colors',
                  theme.cardBg,
                  theme.cardBorder
                )}
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm font-bold', theme.headerText)}>
                      Slot held for 10:00 minutes
                    </p>
                    <p className={cn('mt-1 text-xs leading-5', theme.mutedText)}>
                      {heldSlot.time} · {heldSlot.court}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs">
                      <span className={cn('font-semibold tabular-nums', theme.headerText)}>
                        {formatInr(heldSlot.price)} via UPI
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        Direct venue booking
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHeldSlot(null)}
                  className={cn(
                    'mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors',
                    theme.cardBorder,
                    theme.headerText
                  )}
                >
                  <RotateCcw className="size-3.5" aria-hidden /> Back to live slots
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {activeSport.slots.map((slot) => (
                  <div
                    key={slot.id}
                    className={cn(
                      'flex flex-col gap-2.5 rounded-2xl border p-3.5 shadow-sm transition-colors min-[360px]:flex-row min-[360px]:items-center min-[360px]:justify-between',
                      theme.cardBg,
                      theme.cardBorder
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'grid size-9 shrink-0 place-items-center rounded-xl sm:size-10',
                          theme.iconBg,
                          theme.iconText
                        )}
                      >
                        <CalendarDays className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className={cn('truncate text-xs font-bold tabular-nums sm:text-[13px]', theme.headerText)}>
                          {slot.time}
                        </p>
                        <p className={cn('mt-0.5 truncate text-[11px]', theme.mutedText)}>
                          {slot.court}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 min-[360px]:flex-col min-[360px]:items-end min-[360px]:gap-1">
                      <span className={cn('text-xs font-bold tabular-nums sm:text-[13px]', theme.headerText)}>
                        {formatInr(slot.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setHeldSlot(slot)}
                        className={cn(
                          'inline-flex min-h-11 items-center gap-1 rounded-lg px-3.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-9 sm:px-3 sm:text-[11px]',
                          theme.ctaBg,
                          theme.ctaText
                        )}
                      >
                        Book slot
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center justify-center gap-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">
              <Clock className="size-3" aria-hidden />
              <span className={theme.headerText}>Powered by bookturfly.in</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
