import { ArrowRight, ChevronDown } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText } from '../section-props';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function FaqSection(context: VenueSectionContext) {
  const { content, enabledSections } = context;
  const faq = content.faq.filter(
    (item) => Boolean(cleanSectionText(item.question)) && Boolean(cleanSectionText(item.answer)),
  );
  if (faq.length === 0) return null;

  const canContact = enabledSections.includes('contact');
  const contactHref = context.contactHref ?? '#contact';

  return (
    <section
      id="faq"
      aria-labelledby="venue-site-faq"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-faq"
          eyebrow="Questions"
          title="Frequently asked questions"
          description="Answers from the venue. If something is missing, contact the venue directly."
          action={
            canContact ? (
              <a
                href={contactHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Ask the venue
                <ArrowRight className="size-4" aria-hidden />
              </a>
            ) : null
          }
        />

        <div className="mt-6 rounded-2xl border border-border bg-card px-5 sm:px-6">
          {faq.map((item, index) => {
            const question = cleanSectionText(item.question);
            const answer = cleanSectionText(item.answer);
            if (!question || !answer) return null;
            return (
              <details
                key={`${question}-${index}`}
                className="group border-b border-border last:border-b-0"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 break-words">{question}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="max-w-2xl pb-4 text-sm leading-6 text-muted-foreground">{answer}</p>
              </details>
            );
          })}
        </div>

        <SectionNote>Answers are written by the venue. Confirm anything critical before booking.</SectionNote>
      </SectionContainer>
    </section>
  );
}
