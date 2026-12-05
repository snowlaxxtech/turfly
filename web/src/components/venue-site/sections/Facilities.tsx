import { Check, Sparkles } from 'lucide-react';
import { FacilityIcon, type FacilityIconName } from '@/components/icons/FacilityIcon';
import type { VenueSectionContext } from '../section-props';
import { resolveContactHref, resolveFacilities } from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';

const FACILITY_ICONS: Record<string, FacilityIconName> = {
  parking: 'parking',
  showers: 'showers',
  shower: 'showers',
  floodlights: 'floodlights',
  changing: 'changing',
  changing_room: 'changing',
  drinking_water: 'drinking-water',
  'drinking-water': 'drinking-water',
  first_aid: 'first-aid',
  'first-aid': 'first-aid',
};

export function FacilitiesSection(context: VenueSectionContext) {
  const { venue, content } = context;
  const facilities = resolveFacilities(venue.amenities, content.facilities);
  const contactHref = resolveContactHref(context);

  return (
    <section
      id="facilities"
      aria-labelledby="venue-site-facilities"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-facilities"
          eyebrow="On site"
          title="Facilities"
          description="What you can expect at the venue. Confirm anything essential before you travel."
        />

        {facilities.length === 0 ? (
          <SectionEmptyState
            icon={<Sparkles className="size-5" aria-hidden />}
            title="Facilities are not listed yet"
            description="Ask the venue what is available before you travel."
            action={
              contactHref ? (
                <a
                  href={contactHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Ask the venue
                </a>
              ) : null
            }
          />
        ) : (
            <ul className="mt-6 grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-3">
              {facilities.map((facility) => {
                const icon = FACILITY_ICONS[facility.key];
                return (
                  <li
                    key={facility.label}
                    className="site-card flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      {icon ? (
                        <FacilityIcon
                          name={icon}
                          aria-hidden
                          className="size-4"
                        />
                      ) : (
                        <Check className="size-4" aria-hidden />
                      )}
                    </span>
                    <span className="min-w-0 line-clamp-2 break-words text-sm font-medium leading-snug text-foreground">
                      {facility.label}
                    </span>
                  </li>
                );
              })}
            </ul>
        )}
      </SectionContainer>
    </section>
  );
}
