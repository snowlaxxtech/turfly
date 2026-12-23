import { BadgeCheck, CalendarCheck2, MapPin, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { Badge } from '@/components/ui/badge';
import { sportName } from '@/lib/domain';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText, resolveContactHref, resolveFacilities } from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';

function buildAutoAboutText(context: VenueSectionContext): string | null {
  const { venue, courts, content } = context;
  const name = cleanSectionText(venue.name);
  if (!name) return null;
  const location = [cleanSectionText(venue.locality), cleanSectionText(venue.city)]
    .filter((part): part is string => Boolean(part))
    .join(', ');
  const sportLabels = venue.sports.slice(0, 4).map((sport) => sportName(sport));
  const facilities = resolveFacilities(venue.amenities, content.facilities)
    .slice(0, 4)
    .map((item) => item.label);

  const parts: string[] = [];
  if (sportLabels.length > 0 && location) {
    parts.push(`${name} is a sports venue in ${location} offering ${sportLabels.join(', ')}.`);
  } else if (location) {
    parts.push(`${name} is a bookable sports venue located in ${location}.`);
  } else if (sportLabels.length > 0) {
    parts.push(`${name} offers ${sportLabels.join(', ')} slots for players and local teams.`);
  } else {
    parts.push(`${name} offers direct online turf and court bookings with live slot availability.`);
  }

  if (courts.length > 0) {
    parts.push(
      `Choose from ${courts.length} active ${courts.length === 1 ? 'court' : 'courts'} and reserve your preferred time slot directly with instant confirmation.`
    );
  }
  if (facilities.length > 0) {
    parts.push(`On-site facilities include ${facilities.join(', ')}.`);
  }
  return parts.join(' ');
}

export function AboutSection(context: VenueSectionContext) {
  const { venue, courts, content } = context;
  const contactHref = resolveContactHref(context);
  const about = content.about?.trim() || venue.about?.trim() || buildAutoAboutText(context);
  const highlights = content.highlights
    .map((item) => cleanSectionText(item))
    .filter((item): item is string => Boolean(item))
    .slice(0, 6);
  const sports = venue.sports.slice(0, 5).map((sport) => sportName(sport)).join(', ');
  const location = [venue.locality, venue.city].filter(Boolean).join(', ');
  const cancellation =
    venue.cancellationHours > 0
      ? `Up to ${venue.cancellationHours} hours before`
      : 'Ask the venue';

  return (
    <section
      id="about"
      aria-labelledby="venue-site-about"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-about"
          eyebrow="The venue"
          title="About this venue"
          description="The story and the essentials, in the venue's own words."
        />

        {!about ? (
          <SectionEmptyState
            title="No description yet"
            description="The venue has not added a description. Contact the venue to learn more."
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
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
            <div className="min-w-0">
              <p className="max-w-2xl whitespace-pre-line text-base leading-7 text-muted-foreground">
                {about}
              </p>

              {highlights.length > 0 ? (
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Venue highlights">
                  {highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 text-[11px] font-semibold text-foreground"
                    >
                      {highlight}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="site-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                {venue.verified ? (
                  <Badge variant="default">
                    <BadgeCheck className="size-3" aria-hidden />
                    Verified venue
                  </Badge>
                ) : null}
                {BRAND_CONFIG.showPublicRatings && venue.reviewCount > 0 ? (
                  <Badge variant="secondary">
                    <Star className="size-3 fill-current" aria-hidden />
                    {Number(venue.rating).toFixed(1)} / 5
                  </Badge>
                ) : null}
              </div>

              <dl className="mt-4 divide-y divide-border">
                {sports ? (
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs font-semibold text-muted-foreground">Sports</dt>
                    <dd className="max-w-[60%] text-right text-sm font-medium text-foreground">
                      {sports}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-xs font-semibold text-muted-foreground">Courts</dt>
                  <dd className="text-right text-sm font-medium text-foreground">
                    {courts.length} {courts.length === 1 ? 'active court' : 'active courts'}
                  </dd>
                </div>
                {location ? (
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs font-semibold text-muted-foreground">Area</dt>
                    <dd className="inline-flex items-center gap-1.5 text-right text-sm font-medium text-foreground">
                      <MapPin className="size-3.5 text-primary" aria-hidden />
                      {location}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-xs font-semibold text-muted-foreground">Cancellation</dt>
                  <dd className="inline-flex items-center gap-1.5 text-right text-sm font-medium text-foreground">
                    <CalendarCheck2 className="size-3.5 text-primary" aria-hidden />
                    {cancellation}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </SectionContainer>
    </section>
  );
}
