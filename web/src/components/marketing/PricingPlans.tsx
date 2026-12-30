import { ArrowRight, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { BRAND_CONFIG } from '@/config/brand';
import {
  calculatePlanMonthlyInr,
  formatInr,
  PRICING_TIERS,
  SITE_CONFIG,
} from '@/lib/site-config';
import { cn } from '@/lib/utils';

export function PricingPlans({ compact = false }: { compact?: boolean }) {
  const enterprise10 = calculatePlanMonthlyInr(10, 4).monthlyInr;

  return (
    <div className="space-y-4">
      <div className={cn('grid gap-4', compact ? 'md:grid-cols-3' : 'lg:grid-cols-3')}>
        {PRICING_TIERS.map((tier) => {
          const isFeatured = Boolean(tier.highlight);
          const isEnterprise = tier.id === 'enterprise';
          return (
            <article
              key={tier.id}
              className={cn(
                'relative flex flex-col rounded-2xl border p-5 sm:p-6',
                isFeatured
                  ? 'border-primary/45 bg-[#121f17] text-[#f5f7f3] shadow-xl'
                  : 'border-border bg-card text-foreground'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p
                    className={cn(
                      'text-[10px] font-bold uppercase tracking-[0.16em]',
                      isFeatured ? 'text-[#4ADE80]' : 'text-primary'
                    )}
                  >
                    {tier.capacityLabel}
                  </p>
                  <h3 className="mt-1.5 font-display text-xl font-semibold tracking-[-0.025em]">
                    {tier.name}
                  </h3>
                </div>
                {isFeatured ? (
                  <Badge className="bg-[#4ADE80] text-[#072115]">Most popular</Badge>
                ) : null}
              </div>

              <div className="mt-5 flex items-baseline gap-1.5">
                {BRAND_CONFIG.showPublicPricing ? (
                  <>
                    <span className="font-display text-4xl font-semibold tracking-[-0.04em] tabular-nums">
                      {isEnterprise ? `${formatInr(enterprise10)}+` : formatInr(tier.monthlyPriceInr)}
                    </span>
                    <span
                      className={cn(
                        'text-xs',
                        isFeatured ? 'text-white/65' : 'text-muted-foreground'
                      )}
                    >
                      / month
                    </span>
                  </>
                ) : (
                  <span className="font-display text-2xl font-semibold tracking-[-0.03em]">
                    Custom Quote
                  </span>
                )}
              </div>

              <p
                className={cn(
                  'mt-1.5 text-xs leading-5',
                  isFeatured ? 'text-white/75' : 'text-muted-foreground'
                )}
              >
                {BRAND_CONFIG.showPublicPricing
                  ? isEnterprise
                    ? '₹2,499 + ₹500/court above 9 · capped at ₹9,999/mo (15% off annual)'
                    : tier.annualPriceInr
                      ? `Or ${formatInr(tier.annualPriceInr)}/year (2 months free)`
                      : tier.tagline
                  : 'Custom rates discussed during onboarding (0% commission)'}
              </p>

              <ButtonLink
                href={
                  isEnterprise
                    ? '/contact'
                    : `/owner/signup?plan=monthly&tier=${tier.code}`
                }
                variant={isFeatured ? 'premium' : 'outline'}
                size="lg"
                className="mt-5 h-auto min-h-12 w-full"
              >
                {isEnterprise ? 'Contact Founder Desk' : `Start ${tier.name.split(' ')[0]}`}{' '}
                <ArrowRight aria-hidden />
              </ButtonLink>

              <ul
                className={cn(
                  'mt-5 space-y-2 border-t pt-5 text-xs',
                  isFeatured
                    ? 'border-white/10 text-white/80'
                    : 'border-border text-muted-foreground'
                )}
              >
                {tier.features.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Check
                      className={cn(
                        'mt-0.5 size-3.5 shrink-0',
                        isFeatured ? 'text-[#4ADE80]' : 'text-primary'
                      )}
                      aria-hidden
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        {BRAND_CONFIG.showPublicPricing ? (
          <>
            0% BookTurfly booking commission on all tiers · Founding Tier-2/3 Single Venue Annual Lock:{' '}
            <strong className="text-foreground">
              {formatInr(SITE_CONFIG.foundingTier2AnnualPrice)}/yr (₹999/mo)
            </strong>{' '}
            · Live in 2-3 hours.
          </>
        ) : (
          '0% BookTurfly booking commission on all tiers · Custom flat plan finalized on onboarding call · Live in 2-3 hours.'
        )}
      </p>
    </div>
  );
}
