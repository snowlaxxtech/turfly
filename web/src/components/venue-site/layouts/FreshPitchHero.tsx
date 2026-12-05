import { ArrowRight, CalendarSearch, Clock3, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvailabilityPeek } from '../AvailabilityPeek';
import { SiteImage } from '../SiteImage';
import type { VenueSectionContext } from '../section-props';
import {
  HeroBrandMark,
  HeroCta,
  HeroHighlightChips,
  HeroMeta,
  HeroOpenChip,
  HeroSubheadline,
  buildHeroView,
} from './hero-parts';

export function FreshPitchHero(context: VenueSectionContext) {
  const { venue, heroStyle } = context;
  const view = buildHeroView(context);
  const imageFirst = heroStyle === 'split' || heroStyle === 'centered';

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className="site-hero site-hero--fresh relative overflow-hidden rounded-b-[2rem] bg-[var(--site-hero-background)] pb-8 text-[var(--site-hero-foreground)] shadow-[0_30px_60px_-45px_rgba(0,0,0,0.55)] sm:rounded-b-[3rem] sm:pb-12"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 82% 18%, rgba(255,255,255,0.4), transparent 26rem), repeating-linear-gradient(90deg, transparent 0 72px, rgba(255,255,255,0.2) 72px 73px)',
        }}
      />
      <div className="container-wide relative grid gap-8 py-8 sm:py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:py-14">
        <div className={cn('min-w-0', imageFirst ? '' : 'lg:order-2')}>
          <HeroMeta view={view} verified={venue.verified} />
          {view.hasCustomHeadline ? (
            <div className="mt-5">
              <HeroBrandMark view={view} venueName={venue.name} />
            </div>
          ) : null}
          <h1
            id="venue-site-title"
            className="mt-4 max-w-[16ch] break-words font-display text-[clamp(2.1rem,6vw,4.4rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-white"
          >
            {view.headline}
          </h1>
          <HeroSubheadline view={view} className="mt-4 max-w-xl text-white/80" />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <HeroOpenChip view={view} />
            {view.price ? (
              <span className="inline-flex min-h-9 items-center rounded-full border border-white/20 bg-white/10 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/85">
                From {view.price}/hr
              </span>
            ) : null}
            {view.courtCount > 0 ? (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/85">
                <Clock3 className="size-3" aria-hidden />
                {view.courtCount} {view.courtCount === 1 ? 'court' : 'courts'}
              </span>
            ) : null}
          </div>
          <HeroHighlightChips highlights={view.highlights} className="mt-5" />
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <HeroCta view={view} label={view.canBook ? 'Find a slot' : undefined} />
            <a
              href="#courts"
              className="inline-flex min-h-12 items-center gap-2 rounded-[var(--site-radius-pill)] border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--site-hero-background)]"
            >
              See the courts <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>

        <div className={cn('relative mx-auto w-full max-w-[540px]', imageFirst ? '' : 'lg:order-1')}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-white/15 bg-white/10 shadow-2xl sm:aspect-[16/11]">
            {view.heroImage ? (
              <SiteImage src={view.heroImage} alt={`${venue.name} venue`} priority sizes="(max-width: 1024px) 100vw, 45vw" />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-center">
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, transparent 0 48px, rgba(255,255,255,0.5) 48px 49px), repeating-linear-gradient(0deg, transparent 0 48px, rgba(255,255,255,0.3) 48px 49px)',
                  }}
                />
                <div className="relative px-6">
                  <span className="font-serif text-8xl italic text-white/80">{venue.name.slice(0, 1).toUpperCase()}</span>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
                    <MapPin className="size-3.5" aria-hidden /> {view.location || 'Local venue'}
                  </p>
                </div>
              </div>
            )}
            {view.openState.status === 'open' ? (
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1e5b43]">
                <span className="size-1.5 rounded-full bg-[#1e5b43]" aria-hidden /> Open now
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="container-wide relative z-20 mt-2 sm:mt-4">
        <div className="rounded-[1.5rem] border border-border bg-card p-3 text-foreground shadow-[0_24px_60px_-30px_rgba(23,33,27,0.45)] sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
              <CalendarSearch className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 sm:pl-1">
              {view.showAvailability ? (
                <AvailabilityPeek
                  slug={venue.slug}
                  courtId={view.defaultCourtId}
                  courtName={null}
                  timeZone={venue.timezone}
                  preview={context.preview}
                  bookHref="#book"
                  variant="inline"
                  heading="Today's open times"
                  maxSlots={3}
                />
              ) : (
                <p className="text-sm font-semibold text-muted-foreground">
                  Contact the venue for today&apos;s open times.
                </p>
              )}
            </div>
            <a
              href={view.primaryHref}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-[var(--site-radius-pill)] bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {view.canBook ? 'Book a slot' : 'Contact venue'}
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
