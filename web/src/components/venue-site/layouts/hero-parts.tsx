import { ArrowRight, MapPin, ShieldCheck } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { cn } from '@/lib/utils';
import { SiteImage } from '../SiteImage';
import {
  cleanSectionText,
  formatSectionPrice,
  resolveContactHref,
  resolveOpenState,
  resolveZonedToday,
  safeImageUrl,
  type SectionToday,
  type SectionOpenState,
  type VenueSectionContext,
} from '../section-props';

export interface HeroStat {
  label: string;
  value: string;
}

export interface HeroView {
  headline: string;
  hasCustomHeadline: boolean;
  subheadline: string | null;
  heroImage: string | null;
  logoUrl: string | null;
  price: string | null;
  location: string;
  sports: string;
  sportsCount: number;
  courtCount: number;
  openState: SectionOpenState;
  today: SectionToday;
  highlights: string[];
  canBook: boolean;
  showAvailability: boolean;
  defaultCourtId: string | null;
  defaultCourtName: string | null;
  primaryHref: string;
  primaryLabel: string;
  stats: HeroStat[];
}

export function buildHeroView(context: VenueSectionContext): HeroView {
  const { venue, courts, content, media, preview, enabledSections, bookHref } = context;
  const headline = cleanSectionText(content.headline) ?? venue.name;
  const subheadline = cleanSectionText(content.subheadline) ?? cleanSectionText(venue.tagline);
  const heroImage = safeImageUrl(media.heroImageUrl) ?? safeImageUrl(venue.coverImage);
  const price = formatSectionPrice(venue.startingPricePaise);
  const location = [venue.locality, venue.city].filter(Boolean).join(', ');
  const sportsCount = venue.sports.length;
  const sports = venue.sports.slice(0, 3).map((sport) => sportName(sport)).join(' / ');
  const openState = resolveOpenState(context.hours, venue.timezone);
  const today = resolveZonedToday(venue.timezone);
  const highlights = content.highlights
    .map((item) => cleanSectionText(item))
    .filter((item): item is string => Boolean(item))
    .slice(0, 4);
  const canBook = !preview && courts.length > 0 && enabledSections.includes('live-availability');
  const contactHref = resolveContactHref({ enabledSections, contactHref: context.contactHref });
  const primaryHref = canBook ? bookHref : contactHref ?? '#contact';
  const primaryLabel = canBook ? 'See live slots' : 'Contact the venue';
  const defaultCourt = courts[0] ?? null;
  const showAvailability = courts.length > 0 && enabledSections.includes('live-availability');

  const stats: HeroStat[] = [];
  stats.push({ label: courts.length === 1 ? 'Court' : 'Courts', value: String(courts.length) });
  if (sportsCount > 0) stats.push({ label: sportsCount === 1 ? 'Sport' : 'Sports', value: String(sportsCount) });
  if (price) stats.push({ label: 'From', value: `${price}/hr` });
  if (BRAND_CONFIG.showPublicRatings && venue.reviewCount > 0) {
    stats.push({
      label: venue.reviewCount === 1 ? 'Review' : 'Reviews',
      value: `${Number(venue.rating).toFixed(1)} (${venue.reviewCount})`,
    });
  } else if (venue.cancellationHours > 0) {
    stats.push({ label: 'Free cancel', value: `${venue.cancellationHours}h` });
  }

  return {
    headline,
    hasCustomHeadline: headline !== venue.name,
    subheadline,
    heroImage,
    logoUrl: safeImageUrl(media.logoUrl),
    price,
    location,
    sports,
    sportsCount,
    courtCount: courts.length,
    openState,
    today,
    highlights,
    canBook,
    showAvailability,
    defaultCourtId: defaultCourt?.id ?? null,
    defaultCourtName: defaultCourt?.name ?? null,
    primaryHref,
    primaryLabel,
    stats,
  };
}

export function HeroBackdrop({
  view,
  venueName,
  className,
  priority = true,
  overlayClassName,
}: {
  view: HeroView;
  venueName: string;
  className?: string;
  priority?: boolean;
  overlayClassName?: string;
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      {view.heroImage ? (
        <>
          <SiteImage src={view.heroImage} alt="" fill priority={priority} sizes="100vw" />
          <span className={cn('absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15', overlayClassName)} />
        </>
      ) : (
        <>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, transparent 0 58px, rgba(255,255,255,0.065) 58px 59px), repeating-linear-gradient(0deg, transparent 0 58px, rgba(255,255,255,0.04) 58px 59px), radial-gradient(circle at 22% 18%, rgba(255,255,255,0.16), transparent 30rem)',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/15 via-transparent to-black/50" />
          <span className="absolute -right-6 top-1/2 -translate-y-1/2 font-serif text-[18rem] italic leading-none text-white/[0.06] sm:text-[26rem]">
            {venueName.slice(0, 1).toUpperCase()}
          </span>
        </>
      )}
    </div>
  );
}

export function HeroBrandMark({ view, venueName, light = true }: { view: HeroView; venueName: string; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {view.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={view.logoUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-[var(--site-radius-sm)] object-cover" />
      ) : null}
      <span className={cn('text-xs font-semibold tracking-[-0.01em]', light ? 'text-white/80' : 'text-foreground/75')}>
        {venueName}
      </span>
    </div>
  );
}

export function HeroMeta({
  view,
  verified,
  light = true,
  inheritTone = false,
  className,
}: {
  view: HeroView;
  verified: boolean;
  light?: boolean;
  inheritTone?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold tracking-wide',
        light ? 'text-white/85' : inheritTone ? 'text-current' : 'text-muted-foreground',
        className,
      )}
    >
      {view.location ? (
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-4 shrink-0" aria-hidden />
          {view.location}
        </span>
      ) : null}
      {verified ? (
        <span
          className={cn(
            'inline-flex items-center gap-1.5',
            light ? 'text-white' : inheritTone ? 'text-current' : 'text-primary',
          )}
        >
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          Verified venue
        </span>
      ) : null}
      {view.sports ? <span>{view.sports}</span> : null}
    </div>
  );
}

export function HeroOpenChip({ view, light = true }: { view: HeroView; light?: boolean }) {
  if (!view.openState.label) return null;
  const isOpen = view.openState.status === 'open';
  return (
    <span
      className={cn(
        'inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-bold',
        light
          ? isOpen
            ? 'border-[var(--site-accent)] bg-black/35 text-white'
            : 'border-white/25 bg-black/35 text-white/85'
          : isOpen
            ? 'border-primary/35 bg-primary/10 text-primary'
            : 'border-border bg-card text-muted-foreground',
      )}
    >
      <span className={cn('size-2 rounded-full', isOpen ? 'bg-[var(--site-accent)]' : 'bg-current opacity-50')} aria-hidden />
      {view.openState.label}
    </span>
  );
}

export function HeroStats({
  stats,
  variant = 'glass',
  className,
}: {
  stats: HeroStat[];
  variant?: 'glass' | 'plain' | 'scoreboard';
  className?: string;
}) {
  if (stats.length === 0) return null;
  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden border sm:grid-cols-4',
        variant === 'glass'
          ? 'border-white/15 bg-white/10 text-white'
          : variant === 'scoreboard'
            ? 'border-border bg-border text-foreground'
            : 'border-border bg-border text-foreground',
        className,
      )}
    >
      {stats.map((stat) => (

        <div
          key={stat.label}
          className={cn(
            'min-w-0 p-3',
            variant === 'glass' ? 'bg-black/25 backdrop-blur' : 'bg-card',
          )}
        >
          <dt className={cn('text-[9px] font-bold uppercase tracking-[0.16em]', variant === 'glass' ? 'text-white/55' : 'text-muted-foreground')}>
            {stat.label}
          </dt>
          <dd className={cn('mt-1 font-display font-semibold tabular-nums tracking-[-0.03em]', variant === 'glass' ? 'text-white' : 'text-foreground', variant === 'scoreboard' ? 'font-serif text-lg' : 'text-base')}>
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function HeroHighlightChips({
  highlights,
  light = true,
  className,
}: {
  highlights: string[];
  light?: boolean;
  className?: string;
}) {
  if (highlights.length === 0) return null;
  return (
    <ul className={cn('flex flex-wrap gap-2', className)} aria-label="Venue highlights">
      {highlights.map((highlight) => (
        <li
          key={highlight}
          className={cn(
            'inline-flex min-h-9 items-center rounded-full border px-3 text-[11px] font-semibold backdrop-blur',
            light ? 'border-white/20 bg-white/10 text-white' : 'border-border bg-card text-foreground',
          )}
        >
          {highlight}
        </li>
      ))}
    </ul>
  );
}

export function HeroCta({
  view,
  light = true,
  className,
  label,
}: {
  view: HeroView;
  light?: boolean;
  className?: string;
  label?: string;
}) {
  return (
    <a
      href={view.primaryHref}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--site-accent)] px-6 text-sm font-bold text-[var(--site-accent-foreground)] transition-all hover:brightness-105 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--site-accent)] focus-visible:ring-offset-2',
        light ? 'ring-offset-black' : 'ring-offset-background',
        className,
      )}
    >
      {label ?? view.primaryLabel}
      <ArrowRight className="size-4" aria-hidden />
    </a>
  );
}

export function HeroSubheadline({ view, light = true, className }: { view: HeroView; light?: boolean; className?: string }) {
  if (!view.subheadline) return null;
  return (
    <p
      className={cn(
        'font-serif text-lg italic leading-snug sm:text-xl',
        light ? 'text-white/80' : 'text-muted-foreground',
        className,
      )}
    >
      {view.subheadline}
    </p>
  );
}



