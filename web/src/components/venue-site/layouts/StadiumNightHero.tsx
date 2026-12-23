import { ArrowRight, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { cn } from '@/lib/utils';
import { AvailabilityPeek } from '../AvailabilityPeek';
import type { VenueSectionContext } from '../section-props';
import {
  HeroBackdrop,
  HeroBrandMark,
  HeroCta,
  HeroHighlightChips,
  HeroMeta,
  HeroOpenChip,
  HeroStats,
  HeroSubheadline,
  buildHeroView,
} from './hero-parts';

export function StadiumNightHero(context: VenueSectionContext) {
  const { venue, content, heroStyle } = context;
  const view = buildHeroView(context);
  const splits = heroStyle === 'split';
  const compact = heroStyle === 'compact' || heroStyle === 'centered';

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className="site-hero site-hero--stadium relative isolate overflow-hidden bg-[var(--site-hero-background)] text-[var(--site-hero-foreground)]"
    >
      <HeroBackdrop view={view} venueName={venue.name} />
      <div className="container-wide relative z-10 pb-12 pt-8 sm:pt-12 lg:pb-20 lg:pt-16">
        <div className={cn('grid items-start gap-8 lg:gap-10', splits ? 'lg:grid-cols-2' : 'lg:grid-cols-[1.15fr_0.85fr]')}>
          <div className="min-w-0 max-w-2xl">
            <HeroMeta view={view} verified={venue.verified} />
            {view.hasCustomHeadline ? (
              <div className="mt-5">
                <HeroBrandMark view={view} venueName={venue.name} />
              </div>
            ) : null}
            <h1
              id="venue-site-title"
              className={cn(
                'mt-4 max-w-[16ch] break-words font-display font-semibold leading-[1.02] tracking-[-0.045em] text-white',
                splits ? 'text-[clamp(2.15rem,6vw,4.5rem)]' : 'text-[clamp(2.1rem,5.8vw,4.8rem)]',
              )}
            >
              {view.headline}
            </h1>
            <HeroSubheadline view={view} className="mt-4 max-w-xl" />
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <HeroOpenChip view={view} />
              {BRAND_CONFIG.showPublicRatings && venue.reviewCount > 0 ? (
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/85 backdrop-blur">
                  <Star className="size-3.5 fill-[var(--site-accent)] text-[var(--site-accent)]" aria-hidden />
                  {Number(venue.rating).toFixed(1)} from {venue.reviewCount}
                </span>
              ) : null}
            </div>
            <HeroHighlightChips highlights={view.highlights} className="mt-5" />
            {!view.canBook ? <HeroCta view={view} className="mt-7" /> : null}
          </div>

          <aside className="relative lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-[var(--site-radius-lg)] border border-white/15 bg-black/45 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">
                    Floodlit booking
                  </p>
                  <p className="mt-0.5 truncate font-display text-lg font-semibold tracking-[-0.03em] text-white">
                    {venue.name}
                  </p>
                </div>
                {view.price ? (
                  <div className="shrink-0 text-right">
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/50">From</p>
                    <p className="font-display text-xl font-semibold tabular-nums text-white">{view.price}</p>
                  </div>
                ) : null}
              </div>

              <div className="px-5 py-5">
                {view.showAvailability ? (
                  <AvailabilityPeek
                    slug={venue.slug}
                    courtId={view.defaultCourtId}
                    courtName={context.courts.length > 1 ? view.defaultCourtName : null}
                    timeZone={venue.timezone}
                    preview={context.preview}
                    bookHref="#book"
                    variant="glass"
                    heading="Live tonight"
                    maxSlots={3}
                  />
                ) : (
                  <p className="text-sm leading-6 text-white/70">
                    Contact the venue for tonight&apos;s open times.
                  </p>
                )}

                <HeroStats stats={view.stats} className="mt-5 grid-cols-2 sm:grid-cols-4" />

                <HeroCta view={view} className="mt-5 w-full" label={view.canBook ? 'Book a slot' : undefined} />

                {compact ? (
                  <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
                    Holds last 5 minutes
                  </p>
                ) : null}
              </div>
            </div>

            {!splits ? (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-[var(--site-accent)]" aria-hidden />
                  Live slot calendar
                </span>
                <span>{content.facilities.length > 0 ? `${content.facilities.length} facilities listed` : 'Pay at the venue'}</span>
                <a href="#contact" className="inline-flex min-h-11 items-center gap-1 text-white/70 underline-offset-4 hover:underline">
                  Talk to the venue <ArrowRight className="size-3" aria-hidden />
                </a>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </section>
  );
}

