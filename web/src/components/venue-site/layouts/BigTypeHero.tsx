import { ArrowRight, MapPin } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { cn } from '@/lib/utils';
import { AvailabilityPeek } from '../AvailabilityPeek';
import { SiteImage } from '../SiteImage';
import { cleanSectionText, type VenueSectionContext } from '../section-props';
import { HeroCta, HeroMeta, HeroOpenChip, buildHeroView } from './hero-parts';

export function BigTypeHero(context: VenueSectionContext) {
  const { venue, content, heroStyle } = context;
  const view = buildHeroView(context);
  const hasImage = Boolean(view.heroImage);
  const editorialLine = cleanSectionText(content.highlights[0]);

  return (
    <section
      id="hero"
      aria-labelledby="venue-site-title"
      data-hero-style={heroStyle}
      className={cn(
        'site-hero site-hero--big-type relative isolate overflow-hidden bg-[var(--site-hero-background)]',
        hasImage ? 'text-white' : 'text-foreground',
      )}
    >
      {hasImage ? (
        <div className="absolute inset-0">
          <SiteImage src={view.heroImage as string} alt={`${venue.name} venue`} priority sizes="100vw" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
        </div>
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent 0 84px, color-mix(in srgb, var(--site-border) 60%, transparent) 84px 85px), radial-gradient(circle at 20% 10%, color-mix(in srgb, var(--site-accent) 16%, transparent), transparent 30rem)',
          }}
        />
      )}

      <div className="container-wide relative flex min-h-[58vh] flex-col justify-end pb-10 pt-12 sm:min-h-[68vh] sm:pb-14 sm:pt-16">
        <div className="flex flex-wrap items-center gap-2">
          <HeroOpenChip view={view} light={hasImage} />
          {view.price ? (
            <span
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur',
                hasImage ? 'border-white/25 bg-white/10 text-white' : 'border-border bg-card text-foreground',
              )}
            >
              From {view.price}/hr
            </span>
          ) : null}
          {view.sportsCount > 0 ? (
            <span
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur',
                hasImage ? 'border-white/25 bg-white/10 text-white' : 'border-border bg-card text-foreground',
              )}
            >
              {view.sports}
            </span>
          ) : null}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end">
          <div className="min-w-0">
            <HeroMeta view={view} verified={venue.verified} light={hasImage} />
            <p className={cn('mt-3 text-xs font-semibold tracking-[-0.01em]', hasImage ? 'text-white/75' : 'text-foreground/70')}>
              {venue.name}
            </p>
            <h1
              id="venue-site-title"
              className={cn(
                'mt-4 max-w-[16ch] break-words font-display leading-[0.98] tracking-[-0.045em]',
                heroStyle === 'poster'
                  ? 'text-[clamp(2.3rem,8vw,5.8rem)] font-bold'
                  : 'text-[clamp(2.2rem,7.2vw,5.2rem)] font-semibold',
                hasImage ? 'text-white' : 'text-foreground',
              )}
            >
              {view.headline}
            </h1>
            {view.subheadline ? (
              <p
                className={cn(
                  'mt-5 max-w-xl font-serif text-xl italic leading-snug sm:text-2xl',
                  hasImage ? 'text-white/80' : 'text-muted-foreground',
                )}
              >
                {view.subheadline}
              </p>
            ) : null}
            {editorialLine ? (
              <p className={cn('mt-4 text-xs font-bold uppercase tracking-[0.2em]', hasImage ? 'text-white/60' : 'text-muted-foreground')}>
                {editorialLine}
              </p>
            ) : null}
          </div>

          <div className="lg:pb-2">
            {view.showAvailability ? (
              <div
                className={cn(
                  'rounded-[var(--site-radius-md)] border p-4 backdrop-blur',
                  hasImage ? 'border-white/20 bg-black/35' : 'border-border bg-card/80',
                )}
              >
                <AvailabilityPeek
                  slug={venue.slug}
                  courtId={view.defaultCourtId}
                  courtName={context.courts.length > 1 ? view.defaultCourtName : null}
                  timeZone={venue.timezone}
                  preview={context.preview}
                  bookHref="#book"
                  variant={hasImage ? 'glass' : 'panel'}
                  heading="Today"
                  maxSlots={3}
                />
              </div>
            ) : null}
            <HeroCta view={view} light={hasImage} className="mt-4 w-full" />
            <a
              href="#pricing"
              className={cn(
                'mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--site-radius-sm)] border px-4 text-xs font-bold transition-colors',
                hasImage
                  ? 'border-white/25 text-white hover:bg-white/10'
                  : 'border-border text-foreground hover:border-primary/45 hover:text-primary',
              )}
            >
              See the rate card <ArrowRight className="size-3.5" aria-hidden />
            </a>
          </div>
        </div>

        <dl
          className={cn(
            'mt-8 grid grid-cols-2 gap-px overflow-hidden border',
            venue.reviewCount > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3',
            hasImage ? 'border-white/15 bg-white/10' : 'border-border bg-border',
          )}
        >
          <div className={cn('p-4', hasImage ? 'bg-black/25 backdrop-blur' : 'bg-background')}>
            <dd className={cn('font-display text-[clamp(2.4rem,6vw,4.2rem)] font-black leading-none tabular-nums tracking-[-0.06em]', hasImage ? 'text-white' : 'text-foreground')}>
              {view.courtCount}
            </dd>
            <dt className={cn('mt-2 text-[9px] font-bold uppercase tracking-[0.18em]', hasImage ? 'text-white/55' : 'text-muted-foreground')}>
              {view.courtCount === 1 ? 'Court' : 'Courts'}
            </dt>
          </div>
          <div className={cn('p-4', hasImage ? 'bg-black/25 backdrop-blur' : 'bg-background')}>
            <dd className={cn('font-display text-[clamp(2.4rem,6vw,4.2rem)] font-black leading-none tabular-nums tracking-[-0.06em]', hasImage ? 'text-white' : 'text-foreground')}>
              {view.sportsCount}
            </dd>
            <dt className={cn('mt-2 text-[9px] font-bold uppercase tracking-[0.18em]', hasImage ? 'text-white/55' : 'text-muted-foreground')}>
              {view.sportsCount === 1 ? 'Sport' : 'Sports'}
            </dt>
          </div>
          {BRAND_CONFIG.showPublicRatings && venue.reviewCount > 0 ? (
            <div className={cn('p-4', hasImage ? 'bg-black/25 backdrop-blur' : 'bg-background')}>
              <dd className={cn('font-display text-[clamp(2.4rem,6vw,4.2rem)] font-black leading-none tabular-nums tracking-[-0.06em]', hasImage ? 'text-white' : 'text-foreground')}>
                {Number(venue.rating).toFixed(1)}
              </dd>
              <dt className={cn('mt-2 text-[9px] font-bold uppercase tracking-[0.18em]', hasImage ? 'text-white/55' : 'text-muted-foreground')}>
                {venue.reviewCount} {venue.reviewCount === 1 ? 'review' : 'reviews'}
              </dt>
            </div>
          ) : null}
          <div className={cn('p-4', hasImage ? 'bg-black/25 backdrop-blur' : 'bg-background')}>
            <dd className={cn('font-display text-2xl font-black leading-tight tabular-nums tracking-[-0.04em]', hasImage ? 'text-white' : 'text-foreground')}>
              {view.price ? `${view.price}/hr` : 'Pay at venue'}
            </dd>
            <dt className={cn('mt-2 text-[9px] font-bold uppercase tracking-[0.18em]', hasImage ? 'text-white/55' : 'text-muted-foreground')}>
              {view.price ? 'From' : 'Payment'}
            </dt>
          </div>
        </dl>

        <div className={cn('mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-[10px] font-bold uppercase tracking-[0.16em]', hasImage ? 'border-white/15 text-white/55' : 'border-border text-muted-foreground')}>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden /> {view.location || 'Local venue'}
          </span>
          {view.courtCount > 0 ? <span>{view.courtCount} active {view.courtCount === 1 ? 'court' : 'courts'}</span> : null}
          <span>{content.facilities.length > 0 ? `${content.facilities.length} facilities` : 'Pay at the venue'}</span>
        </div>
      </div>
    </section>
  );
}
