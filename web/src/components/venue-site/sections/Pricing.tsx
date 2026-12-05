import { ArrowRight, Check, Clock3, ShieldCheck, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { PriceTag } from '@/components/ui/PriceTag';
import type { VenueSectionContext } from '../section-props';
import {
  describeRuleSchedule,
  formatSectionPrice,
  priceRuleLabel,
  resolveContactHref,
  resolvePricingRules,
} from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading, SectionNote } from '../section-skeleton';

export function PricingSection(context: VenueSectionContext) {
  const { venue, courts, priceRules, enabledSections, bookHref } = context;
  const rules = resolvePricingRules(priceRules, 6);
  const startingPrice = formatSectionPrice(venue.startingPricePaise);
  const lowestRulePaise =
    rules.length > 0 ? Math.min(...rules.map((rule) => rule.pricePerHourPaise)) : 0;
  const displayPaise = venue.startingPricePaise > 0 ? venue.startingPricePaise : lowestRulePaise;
  const canBook = enabledSections.includes('live-availability');
  const contactHref = resolveContactHref(context);
  const ctaHref = canBook ? bookHref : contactHref;
  const ctaLabel = canBook ? 'Check live slots' : 'Contact the venue';

  return (
    <section
      id="pricing"
      aria-labelledby="venue-site-pricing"
      className="site-pricing scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-pricing"
          eyebrow="Rates"
          title="Pricing"
          description="Rates come from the venue. The exact price for your slot is confirmed when you hold it."
        />

        {!startingPrice && rules.length === 0 ? (
          <SectionEmptyState
            icon={<Wallet className="size-5" aria-hidden />}
            title="Prices are not published yet"
            description="The venue has not shared a rate card. Open the live calendar for the current price."
            action={
              ctaHref ? (
                <a
                  href={ctaHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {ctaLabel}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              ) : null
            }
          />
        ) : (
          <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="site-card site-price-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Per hour</Badge>
                <Badge variant="outline">
                  <Wallet className="size-3" aria-hidden />
                  Pay at the venue
                </Badge>
              </div>

              <div className="mt-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Slots from
                </p>
                {displayPaise > 0 ? (
                  <PriceTag
                    amountPaise={displayPaise}
                    suffix="/ hour"
                    size="lg"
                    className="mt-2 text-foreground"
                  />
                ) : (
                  <p className="mt-2 text-sm font-medium text-muted-foreground">
                    The live calendar shows the current price.
                  </p>
                )}
              </div>

              <ul className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
                <li className="flex gap-2.5">
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  The server confirms the final price when you hold a slot.
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  Payment is collected at the venue unless online payment is enabled.
                </li>
                <li className="flex gap-2.5">
                  <Clock3 className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  Holds last 10 minutes before the slot is released.
                </li>
              </ul>

              {ctaHref ? (
                <a
                  href={ctaHref}
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto"
                >
                  {ctaLabel}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              ) : null}
              <SectionNote className="mt-3">
                Special dates and peak hours can use a different rate.
              </SectionNote>
            </div>

            <div className="site-card site-price-table rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
                <h3 className="font-display text-base font-semibold text-foreground">
                  Venue rate card
                </h3>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {rules.length > 0 ? `${rules.length} listed` : 'Live calendar'}
                </span>
              </div>

              {rules.length === 0 ? (
                <div className="px-5 py-6">
                  <p className="text-sm leading-6 text-muted-foreground">
                    The venue has not listed separate rates. The live calendar shows the price for
                    each slot.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {rules.map((rule) => {
                    const schedule = describeRuleSchedule(rule);
                    return (
                      <li
                        key={rule.id}
                        className="site-price-row flex flex-col gap-1.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            {priceRuleLabel(rule, courts)}
                          </p>
                          {schedule ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">{schedule}</p>
                          ) : (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Applies whenever the rule is active.
                            </p>
                          )}
                        </div>
                        <PriceTag
                          amountPaise={rule.pricePerHourPaise}
                          suffix="/ hour"
                          size="sm"
                          className="shrink-0 text-foreground"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </SectionContainer>
    </section>
  );
}
