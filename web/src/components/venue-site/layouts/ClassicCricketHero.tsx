import { ArrowRight } from 'lucide-react';
import { AvailabilityPeek } from '../AvailabilityPeek';
import { SiteImage } from '../SiteImage';
import type { VenueSectionContext } from '../section-props';
import { HeroCta, HeroOpenChip, HeroStats, buildHeroView } from './hero-parts';

export function ClassicCricketHero(context: VenueSectionContext) {
  const { venue, heroStyle, content } = context;
  const view = buildHeroView(context);
  const hasImage = Boolean(view.heroImage);

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className="site-hero site-hero--classic bg-[var(--site-hero-background)] text-[var(--site-hero-foreground)]"
    >
      <div className="container-wide py-10 sm:py-14 lg:py-16">
        <div className="border-y-2 [border-color:color-mix(in_srgb,var(--site-primary)_35%,transparent)] py-4 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[var(--site-primary)]">
            {venue.name}
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {view.location || venue.city || 'Cricket club'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {view.sports ? <span>{view.sports}</span> : null}
            {content.facilities.length > 0 ? <span>{content.facilities.length} facilities</span> : null}
            {view.courtCount > 0 ? <span>{view.courtCount} {view.courtCount === 1 ? 'ground' : 'grounds'}</span> : null}
          </div>
        </div>

        <div className="mt-8 grid gap-9 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-14">
          <div className="min-w-0">
            <h1
              id="venue-site-title"
              className="max-w-[16ch] break-words font-serif text-[clamp(2.15rem,5.8vw,4.4rem)] font-bold leading-[1.04] tracking-[-0.02em] text-foreground"
            >
              {view.headline}
            </h1>
            {view.subheadline ? (
              <p className="mt-4 max-w-xl font-serif text-xl italic leading-snug text-muted-foreground">
                {view.subheadline}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <HeroOpenChip view={view} light={false} />
              {view.price ? (
                <span className="inline-flex min-h-9 items-center rounded-[var(--site-radius-sm)] border border-[var(--site-border)] bg-card px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-foreground">
                  From {view.price}/hr
                </span>
              ) : null}
            </div>

            <div className="mt-7 overflow-hidden border border-border bg-card">
              {view.showAvailability ? (
                <AvailabilityPeek
                  slug={venue.slug}
                  courtId={view.defaultCourtId}
                  courtName={context.courts.length > 1 ? view.defaultCourtName : null}
                  timeZone={venue.timezone}
                  preview={context.preview}
                  bookHref="#book"
                  variant="scoreboard"
                  heading="Today's card"
                  maxSlots={3}
                  className="p-4"
                />
              ) : (
                <p className="p-4 text-sm text-muted-foreground">Contact the venue for today&apos;s times.</p>
              )}
              <div className="border-t border-border p-4">
                <HeroStats stats={view.stats} variant="scoreboard" />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <HeroCta view={view} light={false} />
              <a
                href="#pricing"
                className="inline-flex min-h-12 items-center gap-2 border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Rate card <ArrowRight className="size-4" aria-hidden />
              </a>
            </div>
          </div>

          <div className="relative">
            <div className="border border-border bg-card p-2">
              <div className="relative aspect-[4/3] overflow-hidden border border-border bg-[var(--site-hero-background)]">
                {hasImage ? (
                  <SiteImage src={view.heroImage as string} alt={`${venue.name} venue`} priority sizes="(max-width: 1024px) 100vw, 46vw" />
                ) : (
                  <div className="absolute inset-0 grid place-items-center text-center">
                    <div
                      aria-hidden
                      className="absolute inset-0 opacity-10"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, transparent 0 60px, currentColor 60px 61px), repeating-linear-gradient(0deg, transparent 0 60px, currentColor 60px 61px)',
                      }}
                    />
                    <div className="relative">
                      <span className="font-serif text-8xl italic text-[var(--site-primary)]">{venue.name.slice(0, 1)}</span>
                      <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.24em] text-muted-foreground">
                        {venue.name}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {venue.verified ? 'Verified club on BookTurfly' : 'Club website on BookTurfly'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

