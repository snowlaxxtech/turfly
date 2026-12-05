import { ArrowRight, CalendarDays } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText } from '../section-props';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function EventsSection({ content, enabledSections }: VenueSectionContext) {
  const events = content.events.filter((event) => Boolean(cleanSectionText(event.title)));
  if (events.length === 0) return null;

  const canContact = enabledSections.includes('contact');

  return (
    <section
      id="events"
      aria-labelledby="venue-site-events"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-events"
          eyebrow="Events"
          title="What is on"
          description="Tournaments, leagues and one-off events published by the venue."
          action={
            canContact ? (
              <a
                href="#contact"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Ask about events
                <ArrowRight className="size-4" aria-hidden />
              </a>
            ) : null
          }
        />

        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {events.map((event, index) => {
            const title = cleanSectionText(event.title);
            const description = cleanSectionText(event.description);
            const schedule = cleanSectionText(event.schedule);
            if (!title) return null;

            return (
              <li
                key={`${title}-${index}`}
                className="flex flex-col rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <CalendarDays className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    {schedule ? (
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                        {schedule}
                      </p>
                    ) : null}
                    <h3 className="mt-1 break-words font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                      {title}
                    </h3>
                  </div>
                </div>
                {description ? (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
                ) : null}
              </li>
            );
          })}
        </ul>

        <SectionNote>
          Event details are published by the venue. Confirm timings and entry rules before you travel.
        </SectionNote>
      </SectionContainer>
    </section>
  );
}
