import { ArrowRight, CalendarClock, Ticket } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText, formatSectionDate, resolveActiveOffers } from '../section-props';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function OffersSection(context: VenueSectionContext) {
  const { content, enabledSections } = context;
  const offers = resolveActiveOffers(content.offers);
  if (offers.length === 0) return null;

  const canContact = enabledSections.includes('contact');
  const contactHref = context.contactHref ?? '#contact';

  return (
    <section
      id="offers"
      aria-labelledby="venue-site-offers"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-offers"
          eyebrow="Offers"
          title="Current offers"
          description="Offers published by the venue. Confirm the details before you book."
          action={
            canContact ? (
              <a
                href={contactHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Ask about offers
                <ArrowRight className="size-4" aria-hidden />
              </a>
            ) : null
          }
        />

        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer, index) => {
            const title = cleanSectionText(offer.title);
            if (!title) return null;
            const description = cleanSectionText(offer.description);
            const badge = cleanSectionText(offer.badge);
            const validUntil = formatSectionDate(offer.validUntil);

            return (
              <li
                key={`${title}-${index}`}
                className="relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-1 bg-accent"
                />
                <div className="flex items-start justify-between gap-3 pl-2">
                  <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                    <Ticket className="size-4" aria-hidden />
                  </span>
                  {badge ? (
                    <span className="inline-flex items-center rounded-full border [border-color:color-mix(in_srgb,var(--site-accent)_35%,transparent)] [background-color:color-mix(in_srgb,var(--site-accent)_10%,transparent)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-foreground">
                      {badge}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-4 break-words pl-2 font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                  {title}
                </h3>

                {description ? (
                  <p className="mt-1.5 pl-2 text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                ) : null}

                {validUntil ? (
                  <p className="mt-auto flex items-center gap-1.5 pl-2 pt-4 text-[11px] font-semibold text-muted-foreground">
                    <CalendarClock className="size-3.5 text-primary" aria-hidden />
                    Valid until {validUntil}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>

        <SectionNote>
          Offers are set by the venue. Ask for the current terms when you contact the venue or book.
        </SectionNote>
      </SectionContainer>
    </section>
  );
}
