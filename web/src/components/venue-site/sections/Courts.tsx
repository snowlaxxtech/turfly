import { ArrowRight, LayoutGrid } from 'lucide-react';
import { SportIconName } from '@/components/icons/SportIcon';
import { sportName } from '@/lib/domain';
import { titleCase } from '@/lib/utils';
import type { VenueSectionContext } from '../section-props';
import {
  courtGridClass,
  formatSectionPrice,
  resolveContactHref,
  resolveCourtPricePaise,
} from '../section-props';
import { CourtShowcase, type CourtShowcaseItem } from '../CourtShowcase';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';

function sportIconName(sportSlug: string | undefined): SportIconName {
  if (!sportSlug) return 'multi-sport';
  if (sportSlug.startsWith('football')) return 'football';
  if (sportSlug === 'cricket' || sportSlug === 'box-cricket') return 'cricket';
  if (
    sportSlug === 'badminton' ||
    sportSlug === 'tennis' ||
    sportSlug === 'basketball' ||
    sportSlug === 'volleyball' ||
    sportSlug === 'pickleball'
  ) {
    return sportSlug;
  }
  return 'multi-sport';
}

function surfaceFromDescription(description: string | null): string | null {
  if (!description) return null;
  const match = /\b(indoor|outdoor)\b/i.exec(description);
  if (!match) return null;
  return titleCase(match[1].toLowerCase());
}

export function CourtsSection(context: VenueSectionContext) {
  const { venue, courts, priceRules, enabledSections, bookHref } = context;
  const canBook = enabledSections.includes('live-availability');
  const contactHref = resolveContactHref(context);
  const ctaHref = canBook ? bookHref : contactHref ?? '#contact';
  const ctaLabel = canBook ? 'Check live slots' : 'Contact the venue';

  const items: CourtShowcaseItem[] = courts.map((court) => {
    const pricePaise = resolveCourtPricePaise(court.id, priceRules, venue.startingPricePaise);
    const sports = court.supportedSports.map((sport) => {
      const label = sportName(sport);
      return label === sport ? titleCase(sport) : label;
    });
    return {
      id: court.id,
      name: court.name,
      description: court.description,
      sports,
      icon: sportIconName(court.supportedSports[0]),
      durationMinutes: court.defaultDurationMinutes,
      price: formatSectionPrice(pricePaise),
      surface: surfaceFromDescription(court.description),
    };
  });

  return (
    <section
      id="courts"
      aria-labelledby="venue-site-courts"
      className="site-courts scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-courts"
          eyebrow="Play"
          title="Courts"
          description="Every active court at this venue, with the sports it supports and the usual session length."
          action={
            courts.length > 0 && ctaHref ? (
              <a
                href={ctaHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--site-radius-sm)] border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {ctaLabel}
                <ArrowRight className="size-4" aria-hidden />
              </a>
            ) : null
          }
        />

        {courts.length === 0 ? (
          <SectionEmptyState
            icon={<LayoutGrid className="size-5" aria-hidden />}
            title="Courts are being added"
            description="This venue has not listed an active court yet. Contact the venue before travelling."
            action={
              contactHref ? (
                <a
                  href={contactHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Contact the venue
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              ) : null
            }
          />
        ) : (
          <CourtShowcase courts={items} gridClassName={courtGridClass(courts.length)} bookHref={ctaHref} canBook={canBook} />
        )}
      </SectionContainer>
    </section>
  );
}
