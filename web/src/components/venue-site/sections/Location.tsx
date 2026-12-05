import { CalendarClock, Clock3, CloudRain, MapPin, Navigation, ParkingCircle, Wallet } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import {
  SECTION_DAY_FULL_LABELS,
  formatHourRange,
  resolveAddressLines,
  resolveContactHref,
  resolveMapsHref,
  sortHours,
} from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';
import { VenueMapCard } from '../VenueMapCard';

export function LocationSection(context: VenueSectionContext) {
  const { venue, hours } = context;
  const addressLines = resolveAddressLines(context);
  const mapsHref = resolveMapsHref(context);
  const contactHref = resolveContactHref(context);
  const sortedHours = sortHours(hours);
  const hasLocation = addressLines.length > 0 || Boolean(mapsHref) || sortedHours.length > 0;
  const rainPolicy = context.venue.rainPolicy?.trim() || null;
  const landmark = venue.landmark?.trim() || null;
  const pincode = venue.pincode?.trim() || null;
  const parkingInstructions = venue.parkingInstructions?.trim() || null;

  return (
    <section
      id="location"
      aria-labelledby="venue-site-location"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-location"
          eyebrow="Visit"
          title="Find the venue"
          description="The address, opening hours and booking terms. Confirm the route before you travel."
        />

        {!hasLocation ? (
          <SectionEmptyState
            icon={<MapPin className="size-5" aria-hidden />}
            title="Location details are not listed yet"
            description="Contact the venue for the address and directions."
            action={
              contactHref ? (
                <a
                  href={contactHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Contact the venue
                </a>
              ) : null
            }
          />
        ) : (
          <>
            <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-2">
            <div className="site-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                  <MapPin className="size-4" aria-hidden />
                </span>
                {mapsHref ? (
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <Navigation className="size-3.5" aria-hidden />
                    Directions
                  </a>
                ) : null}
              </div>

              <h3 className="mt-4 font-display text-lg font-semibold text-foreground">Address</h3>
              {addressLines.length > 0 ? (
                <address className="mt-1 not-italic text-sm leading-6 text-muted-foreground">
                  {addressLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </address>
              ) : (
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Contact the venue for the address.
                </p>
              )}

              {landmark || pincode ? (
                <dl className="mt-3 grid gap-1 text-xs text-muted-foreground">
                  {landmark ? (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-foreground">Landmark</dt>
                      <dd className="min-w-0 break-words">{landmark}</dd>
                    </div>
                  ) : null}
                  {pincode ? (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-foreground">PIN</dt>
                      <dd>{pincode}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {parkingInstructions ? (
                <div className="mt-4 rounded-xl border border-border bg-background p-3">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <ParkingCircle className="size-4 text-primary" aria-hidden />
                    Parking
                  </h4>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{parkingInstructions}</p>
                </div>
              ) : null}

              <div className="mt-5 border-t border-border pt-4">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                  <Clock3 className="size-4 text-primary" aria-hidden />
                  Opening hours
                </h3>
                {sortedHours.length === 0 ? (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Contact the venue for opening hours.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-border">
                    {sortedHours.map((hour) => (
                      <li
                        key={hour.weekday}
                        className="flex min-h-11 items-center justify-between gap-4 py-1.5 text-sm"
                      >
                        <span className="font-medium text-foreground">
                          {SECTION_DAY_FULL_LABELS[hour.weekday]}
                        </span>
                        <span className="text-right tabular-nums text-muted-foreground">
                          {formatHourRange(hour)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="site-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                  <CalendarClock className="size-4" aria-hidden />
                </span>
                <span className="inline-flex min-h-9 items-center rounded-full border border-border bg-background px-3 text-[11px] font-semibold text-muted-foreground">
                  Booking terms
                </span>
              </div>

              <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                Cancellation and refunds
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Cancel up to {venue.cancellationHours} hours before the slot. The venue returns{' '}
                {venue.refundPercentage}% of any amount paid.
              </p>

              <div className="mt-5 border-t border-border pt-4">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                  <Wallet className="size-4 text-primary" aria-hidden />
                  Payment
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Payment is collected at the venue unless online payment is enabled for this venue.
                </p>
              </div>

              {rainPolicy ? (
                <div className="mt-5 border-t border-border pt-4">
                  <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                    <CloudRain className="size-4 text-primary" aria-hidden />
                    Rain policy
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{rainPolicy}</p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6">
              <VenueMapCard
                venueName={venue.name}
                addressLines={addressLines}
                mapsHref={mapsHref}
                lat={venue.lat}
                lng={venue.lng}
              />
            </div>
          </>
        )}
      </SectionContainer>
    </section>
  );
}
