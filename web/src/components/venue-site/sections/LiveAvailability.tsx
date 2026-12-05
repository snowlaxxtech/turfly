import { CalendarCheck2, MessageCircle, ShieldCheck, Timer } from 'lucide-react';
import BookingWidget from '@/components/venue/BookingWidgetLoader';
import type { VenueSectionContext } from '../section-props';
import { resolveContactHref } from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';

export function LiveAvailabilitySection({
  venue,
  courts,
  preview,
  onlineEnabled,
  enabledSections,
  user,
}: VenueSectionContext) {
  const contactHref = resolveContactHref({ enabledSections });

  return (
    <section
      id="live-availability"
      aria-labelledby="venue-site-availability"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-availability"
          eyebrow="Booking"
          title="Live availability"
          description="Pick a date to see open times and the exact price. Availability is read from the venue calendar."
          action={
            courts.length > 0 ? (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[11px] font-semibold text-muted-foreground">
                <CalendarCheck2 className="size-3.5 text-primary" aria-hidden />
                {courts.length} {courts.length === 1 ? 'court' : 'courts'}
              </span>
            ) : null
          }
        />

        <div id="book" className="mt-6 scroll-mt-24">
          {preview ? (
            <div className="rounded-2xl border border-amber-600/35 bg-amber-500/[0.06] p-5 sm:p-6">
              <p className="eyebrow text-amber-800 dark:text-amber-300">Preview only</p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground">
                Booking is disabled in this preview. It opens after the venue is approved and its
                subscription is active.
              </p>
              {contactHref ? (
                <a
                  href={contactHref}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  Contact the venue
                </a>
              ) : null}
            </div>
          ) : courts.length === 0 ? (
            <SectionEmptyState
              icon={<CalendarCheck2 className="size-5" aria-hidden />}
              title="Booking is not open yet"
              description="This venue has not added an active court. Contact the venue before travelling."
              action={
                contactHref ? (
                  <a
                    href={contactHref}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    Contact the venue
                  </a>
                ) : null
              }
            />
          ) : (
            <div className="mx-auto max-w-4xl">
              <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="size-3.5 text-primary" aria-hidden />
                  10 minute hold
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-primary" aria-hidden />
                  Confirmed on the server
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck2 className="size-3.5 text-primary" aria-hidden />
                  Payment methods are shown at checkout
                </span>
              </div>
              <div className="site-card overflow-hidden rounded-2xl border border-border bg-card">
                <BookingWidget
                  slug={venue.slug}
                  venueName={venue.name}
                  onlineEnabled={onlineEnabled}
                  courts={courts.map((court) => ({
                    id: court.id,
                    name: court.name,
                    supported_sports: court.supportedSports,
                    default_duration_minutes: court.defaultDurationMinutes,
                  }))}
                  cancellationHours={venue.cancellationHours}
                  refundPercentage={venue.refundPercentage}
                  user={user}
                />
              </div>
            </div>
          )}
        </div>
      </SectionContainer>
    </section>
  );
}
