import Link from 'next/link';
import { ArrowRight, ScrollText } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText } from '../section-props';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function RulesSection({ content, policiesHref }: VenueSectionContext) {
  const rules = content.rules
    .map((rule) => cleanSectionText(rule))
    .filter((rule): rule is string => Boolean(rule));
  if (rules.length === 0) return null;

  return (
    <section
      id="rules"
      aria-labelledby="venue-site-rules"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-rules"
          eyebrow="Before you play"
          title="Venue rules"
          description="Rules set by the venue. They apply to every booking and every player."
          action={
            policiesHref ? (
              <Link
                href={policiesHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Booking policies
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null
          }
        />

        <ol className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:px-6">
          {rules.map((rule, index) => (
            <li key={`${rule}-${index}`} className="flex gap-4 py-4">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold tabular-nums text-primary"
              >
                {index + 1}
              </span>
              <p className="pt-1 text-sm leading-6 text-foreground">{rule}</p>
            </li>
          ))}
        </ol>

        <SectionNote>
          <span className="inline-flex items-center gap-1.5">
            <ScrollText className="size-3.5 text-primary" aria-hidden />
            Rules are set by the venue and can change. Confirm the current rules when you arrive.
          </span>
        </SectionNote>
      </SectionContainer>
    </section>
  );
}
