import { ArrowRight, BadgeCheck, Check, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { annualMonthlyEquivalent, annualSaving, formatInr, SITE_CONFIG } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const INCLUDED = [
  'Branded website, logo and custom pages',
  'Use your own domain like book.yourturf.in',
  'Live calendar with 5-minute UPI slot holds',
  'Walk-in, phone and online bookings',
  'Direct UPI settlement to your own bank account',
  'Customers, coupons and promotions',
  'Money ledger, expenses and cash closing',
  'Staff roles and permissions',
  'CSV exports and monthly reports',
];

export function PricingPlans({ compact = false }: { compact?: boolean }) {
  const saving = annualSaving();
  const monthlyEquivalent = annualMonthlyEquivalent();

  return (
    <div className={cn('grid gap-4', compact ? 'sm:grid-cols-2' : 'lg:grid-cols-2')}>
      <article className="relative flex flex-col rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Monthly</p>
            <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.03em]">BookTurfly Venue</h3>
          </div>
          <Badge variant="outline">Flexible</Badge>
        </div>
        <div className="mt-7 flex items-end gap-2">
          <span className="font-display text-4xl font-semibold tracking-[-0.05em]">{formatInr(SITE_CONFIG.pricePerMonth)}</span>
          <span className="pb-1.5 text-xs text-muted-foreground">/ venue / month</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          1 venue, 1-3 courts. Billed monthly. Need 4-9 courts or up to 3 venues? Growth is ₹2,499/mo; 10+ courts add ₹500/court above 9 (capped at ₹9,999/mo).
        </p>
        <ButtonLink href="/owner/signup?plan=monthly" variant="outline" size="lg" className="mt-6 h-auto min-h-12 w-full">
          Start monthly <ArrowRight aria-hidden />
        </ButtonLink>
        <ul className="mt-6 space-y-2 text-xs text-muted-foreground">
          {INCLUDED.map((item) => (
            <li key={item} className="flex gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden /> {item}
            </li>
          ))}
        </ul>
      </article>

      <article className="relative flex flex-col overflow-hidden rounded-2xl border border-primary/40 bg-[#17211b] p-5 text-[#f5f2ea] shadow-xl sm:p-7">
        <div className="absolute right-4 top-4 rounded-full bg-[#c9f16c] px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-[#10210e]">
          2 months free
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f16c]">Annual - best value</p>
          <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.03em]">BookTurfly Venue Annual</h3>
        </div>
        <div className="mt-7 flex flex-wrap items-end gap-x-3 gap-y-1">
          <span className="font-display text-5xl font-semibold tracking-[-0.05em]">{formatInr(SITE_CONFIG.annualPrice)}</span>
          <span className="pb-2 text-xs text-white/45">/ venue / year</span>
          <span className="pb-2 text-sm font-semibold text-white/35 line-through decoration-white/40">
            {formatInr(SITE_CONFIG.annualListPrice)}
          </span>
        </div>
        <p className="mt-2 text-xs leading-5 text-white/60">
          1 venue, 1-3 courts ({formatInr(monthlyEquivalent)}/mo effective, saving {formatInr(saving)} - 2 months free). Founding Tier-2/3 Annual Lock: ₹11,988/yr (₹999/mo).
        </p>
        <ButtonLink href="/owner/signup?plan=annual" variant="premium" size="lg" className="mt-6 h-auto min-h-12 w-full">
          Start annual and save {formatInr(saving)} <ArrowRight aria-hidden />
        </ButtonLink>
        <ul className="mt-6 space-y-2 text-xs text-white/70">
          {INCLUDED.map((item) => (
            <li key={item} className="flex gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-[#c9f16c]" aria-hidden /> {item}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[10px] font-semibold text-white/50">
          <span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-3.5 text-[#c9f16c]" aria-hidden /> Setup included</span>
          <span className="inline-flex items-center gap-1.5"><Sparkles className="size-3.5 text-[#c9f16c]" aria-hidden /> Price locked for 12 months</span>
        </div>
      </article>
    </div>
  );
}
