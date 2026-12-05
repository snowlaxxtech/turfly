import { ArrowRight } from 'lucide-react';
import { AvailabilityPeek } from '../AvailabilityPeek';
import { SiteImage } from '../SiteImage';
import type { VenueSectionContext } from '../section-props';
import { HeroCta, HeroMeta, HeroOpenChip, buildHeroView } from './hero-parts';

export function MinimalCleanHero(context: VenueSectionContext) {
  const { venue, heroStyle, content } = context;
  const view = buildHeroView(context);
  const wide = heroStyle === 'full-bleed' || heroStyle === 'poster';

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className="site-hero site-hero--minimal bg-background"
    >
      <div className="container-wide py-10 sm:py-14 lg:py-20">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <HeroMeta view={view} verified={venue.verified} light={false} className="text-[10px]" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {view.today.weekdayShort} {view.today.day} {view.today.monthShort}
          </span>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-muted-foreground">
              {content.headline ? venue.name : 'Booking website'}
            </p>
            <h1
              id="venue-site-title"
              className="mt-4 max-w-[18ch] break-words font-display text-[clamp(2.1rem,5vw,3.9rem)] font-medium leading-[1.06] tracking-[-0.04em] text-foreground"
            >
              {view.headline}
            </h1>
            <p className="mt-5 max-w-xl font-serif text-xl italic leading-relaxed text-muted-foreground">
              {view.subheadline ||
                [view.location, view.sports].filter(Boolean).join(' / ') ||
                'Live slots, real prices and a calendar that stays in sync with the venue.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-5">
              <HeroOpenChip view={view} light={false} />
              {view.price ? (
                <span className="text-xs font-semibold text-foreground">
                  From {view.price}/hr
                </span>
              ) : null}
              {view.courtCount > 0 ? (
                <span className="text-xs font-semibold text-foreground">
                  {view.courtCount} {view.courtCount === 1 ? 'court' : 'courts'}
                </span>
              ) : null}
              <a
                href="#courts"
                className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
              >
                Court list <ArrowRight className="size-3.5" aria-hidden />
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <div className="border border-border bg-card p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Today</p>
              {view.showAvailability ? (
                <AvailabilityPeek
                  slug={venue.slug}
                  courtId={view.defaultCourtId}
                  courtName={context.courts.length > 1 ? view.defaultCourtName : null}
                  timeZone={venue.timezone}
                  preview={context.preview}
                  bookHref="#book"
                  variant="minimal"
                  heading="Open slots"
                  maxSlots={3}
                  className="mt-1"
                />
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">Contact the venue for today&apos;s times.</p>
              )}
              <HeroCta view={view} light={false} className="mt-5 w-full rounded-none" />
              <p className="mt-3 text-[10px] leading-5 text-muted-foreground">
                The calendar is the source of truth for times and prices.
              </p>
            </div>

            {view.heroImage && wide ? (
              <div className="relative mt-4 aspect-[4/3] overflow-hidden border border-border">
                <SiteImage src={view.heroImage} alt={`${venue.name} venue`} priority sizes="(max-width: 1024px) 100vw, 33vw" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
