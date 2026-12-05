import { ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AvailabilityPeek } from '../AvailabilityPeek';
import { SiteImage } from '../SiteImage';
import type { VenueSectionContext } from '../section-props';
import { HeroCta, HeroMeta, buildHeroView } from './hero-parts';

export function CourtPopHero(context: VenueSectionContext) {
  const { venue, heroStyle } = context;
  const view = buildHeroView(context);
  const centered = heroStyle === 'centered' || heroStyle === 'compact';

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className="site-hero site-hero--pop relative isolate overflow-hidden rounded-b-[2rem] bg-[var(--site-accent)] text-[var(--site-accent-foreground)] sm:rounded-b-[3rem]"
    >
      <div
        aria-hidden
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 18%, rgba(255,255,255,0.55), transparent 22rem), repeating-linear-gradient(135deg, transparent 0 42px, rgba(255,255,255,0.12) 42px 43px)',
        }}
      />
      <div className={cn('container-wide relative grid gap-8 py-10 sm:py-14 lg:items-center lg:gap-12 lg:py-16', centered ? 'lg:grid-cols-[1fr_0.85fr]' : 'lg:grid-cols-[1.1fr_0.9fr]')}>
        <div className="min-w-0">
          <HeroMeta view={view} verified={venue.verified} light={false} inheritTone />
          <p className="mt-3 text-xs font-semibold tracking-[-0.01em]">{venue.name}</p>
          <h1
            id="venue-site-title"
            className="mt-4 max-w-[15ch] break-words font-display text-[clamp(2.15rem,6.5vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.045em]"
          >
            {view.headline}
          </h1>
          {view.subheadline ? (
            <p className="mt-4 max-w-xl font-display text-lg font-medium leading-snug sm:text-xl">
              {view.subheadline}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-end gap-3">
            <div className="flex size-24 flex-col items-center justify-center rounded-[1.5rem] bg-[var(--site-accent-foreground)] text-[var(--site-accent)] shadow-xl sm:size-28">
              <span className="text-[10px] font-black uppercase tracking-[0.18em]">{view.today.weekdayShort}</span>
              <span className="font-display text-4xl font-black leading-none tabular-nums sm:text-5xl">{view.today.day}</span>
              <span className="text-[10px] font-black uppercase tracking-[0.18em]">{view.today.monthShort}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full [background-color:color-mix(in_srgb,var(--site-accent-foreground)_12%,transparent)] px-4 text-xs font-bold">
                <Sparkles className="size-4" aria-hidden />
                {view.openState.label ?? 'Today'}
              </span>
              {view.price ? (
                <span className="inline-flex min-h-11 items-center rounded-full bg-[var(--site-accent-foreground)] px-4 text-xs font-black tabular-nums text-[var(--site-accent)]">
                  From {view.price}/hr
                </span>
              ) : null}
              {view.courtCount > 0 ? (
                <span className="inline-flex min-h-11 items-center rounded-full border border-current px-4 text-xs font-bold">
                  {view.courtCount} {view.courtCount === 1 ? 'court' : 'courts'}
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <HeroCta
              view={view}
              className="bg-[var(--site-accent-foreground)] text-[var(--site-accent)]"
            />
            <a
              href="#courts"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-current px-5 text-sm font-bold transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
            >
              Pick a court <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-[2rem] border-4 [border-color:color-mix(in_srgb,var(--site-accent-foreground)_25%,transparent)] bg-[var(--site-accent-foreground)] shadow-2xl">
            <div className="relative aspect-[4/3]">
              {view.heroImage ? (
                <SiteImage src={view.heroImage} alt={`${venue.name} venue`} priority sizes="(max-width: 1024px) 100vw, 45vw" />
              ) : (
                <div className="absolute inset-0 grid place-items-center bg-[var(--site-accent-foreground)] text-[var(--site-accent)]">
                  <div
                    aria-hidden
                    className="absolute inset-0 opacity-10"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, transparent 0 52px, currentColor 52px 53px), repeating-linear-gradient(0deg, transparent 0 52px, currentColor 52px 53px)',
                    }}
                  />
                  <span className="relative font-display text-8xl font-black">{venue.name.slice(0, 1).toUpperCase()}</span>
                </div>
              )}
            </div>
            <div className="bg-[var(--site-accent-foreground)] p-3 text-[var(--site-accent)]">
              {view.showAvailability ? (
                <AvailabilityPeek
                  slug={venue.slug}
                  courtId={view.defaultCourtId}
                  courtName={context.courts.length > 1 ? view.defaultCourtName : null}
                  timeZone={venue.timezone}
                  preview={context.preview}
                  bookHref="#book"
                  variant="pills"
                  heading="Next up today"
                  maxSlots={3}
                />
              ) : (
                <p className="px-1 py-2 text-sm font-bold">Contact the venue for today&apos;s open times.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


