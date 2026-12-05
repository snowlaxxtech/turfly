import { ArrowRight, GraduationCap } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText } from '../section-props';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function CoachingSection({ content, enabledSections }: VenueSectionContext) {
  const coaching = content.coaching;
  if (!coaching) return null;

  const title = cleanSectionText(coaching.title);
  if (!title) return null;

  const description = cleanSectionText(coaching.description);
  const programs = coaching.programs
    .map((program) => cleanSectionText(program))
    .filter((program): program is string => Boolean(program));
  const canContact = enabledSections.includes('contact');

  return (
    <section
      id="coaching"
      aria-labelledby="venue-site-coaching"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-coaching"
          eyebrow="Coaching"
          title={title}
          action={
            canContact ? (
              <a
                href="#contact"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Ask about coaching
                <ArrowRight className="size-4" aria-hidden />
              </a>
            ) : null
          }
        />

        <div className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm leading-6 text-muted-foreground">
                {description ??
                  'Coaching is available at this venue. Contact the venue for current batches and fees.'}
              </p>
              {programs.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Coaching programs">
                  {programs.map((program) => (
                    <li
                      key={program}
                      className="inline-flex min-h-9 items-center rounded-full border border-border bg-background px-3 text-[11px] font-semibold text-foreground"
                    >
                      {program}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </div>

        <SectionNote>
          Coaching is arranged by the venue. Ask about schedules, group sizes and fees before you
          book.
        </SectionNote>
      </SectionContainer>
    </section>
  );
}
