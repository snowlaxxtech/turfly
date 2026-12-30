'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  Building2,
  Check,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { BRAND_CONFIG, brandWhatsAppHref } from '@/config/brand';
import { WhatsAppActionButton } from '@/components/common/WhatsAppAction';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { formatInr } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const CORE_FEATURES = [
  'Own branded website + fast /book link for Google Maps & Instagram',
  'Unified Owner Ops Console (Online UPI + Walk-ins + Phone holds)',
  'Caretaker staff roles with cash-leakage tracking & nightly ledger',
  'Automated WhatsApp booking confirmations, 2-hr reminders & EOD summary',
  'Direct Razorpay UPI payouts (0% BookTurfly cut) or Pay at Venue',
];

const DFY_FEATURES = [
  'Google Maps "Book Online" button setup on your profile',
  'Printable counter & dugout QR standee design ready for print',
  'Full court, weekday/weekend slot & pricing onboarding by our team',
];

export function HomePricingSavings() {
  const [billing, setBilling] = React.useState<'monthly' | 'annual'>('monthly');
  const [quoteOpen, setQuoteOpen] = React.useState(false);
  const [quoteTurf, setQuoteTurf] = React.useState('');
  const [quoteCourts, setQuoteCourts] = React.useState('2');
  const [quoteMode, setQuoteMode] = React.useState<'multi-turf' | 'per-booking'>('multi-turf');

  const isAnnual = billing === 'annual';
  const monthlyCore = BRAND_CONFIG.pricing.coreMonthlyInr;
  const annualCore = BRAND_CONFIG.pricing.coreAnnualInr;
  const addonMonthly = BRAND_CONFIG.pricing.growthAlertsAddonMonthlyInr;
  const annualSaving = monthlyCore * 12 - annualCore;
  const showPricing = BRAND_CONFIG.showPublicPricing;

  const customQuoteWaUrl = React.useMemo(() => {
    const modeText =
      quoteMode === 'per-booking'
        ? 'zero-fixed-cost per-booking pricing'
        : `multi-turf pricing (${quoteCourts || '2+'} courts/venues)`;
    const namePart = quoteTurf.trim() ? ` for ${quoteTurf.trim()}` : '';
    return brandWhatsAppHref(
      `Hi BookTurfly, I want a Custom Quote${namePart} for ${modeText}.`
    );
  }, [quoteCourts, quoteMode, quoteTurf]);

  const dfyWaUrl = brandWhatsAppHref(
    'Hi BookTurfly, I want the Done-For-You Launch Pack (Google Maps Book button + QR standee + full onboarding).'
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {showPricing ? 'Simple Flat Pricing · 0% Commission' : 'Custom Plans · 0% Booking Commission'}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
            {showPricing
              ? 'One clear plan. Zero commission surprises.'
              : 'Custom rates discussed during onboarding.'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Online UPI payments go straight to your bank at the {BRAND_CONFIG.razorpayPartnerFeeLabel}.
          </p>
        </div>

        {showPricing ? (
          <div
            role="tablist"
            aria-label="Billing interval"
            className="grid w-full grid-cols-2 rounded-xl border border-border bg-secondary p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isAnnual}
              onClick={() => setBilling('monthly')}
              className={cn(
                'min-h-11 rounded-lg px-4 text-xs font-semibold transition-colors sm:min-h-9',
                !isAnnual
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isAnnual}
              onClick={() => setBilling('annual')}
              className={cn(
                'min-h-11 rounded-lg px-4 text-xs font-semibold transition-colors sm:min-h-9',
                isAnnual
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Annual · Save <NumberOdometer value={formatInr(annualSaving)} />
            </button>
          </div>
        ) : null}
      </div>

      {/* Main Pricing Cards */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Core Plan */}
        <article className="flex flex-col rounded-2xl border-2 border-primary/40 bg-card p-5 shadow-md sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center rounded-full bg-primary/12 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
                {showPricing ? 'Core Plan' : 'Turf Partner Plan'}
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-foreground sm:text-2xl">
                Complete Turf Website &amp; Ops Desk
              </h3>
            </div>
            <div className="text-left sm:text-right">
              {showPricing ? (
                <>
                  <p className="font-display text-3xl font-bold tracking-[-0.03em] tabular-nums text-foreground sm:text-4xl">
                    <NumberOdometer value={isAnnual ? formatInr(annualCore) : formatInr(monthlyCore)} />
                    <span className="text-sm font-semibold text-muted-foreground">
                      {isAnnual ? '/yr' : '/mo'}
                    </span>
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {isAnnual ? (
                      <>
                        Only <NumberOdometer value={formatInr(Math.round(annualCore / 12))} />/mo · Save{' '}
                        <NumberOdometer value={formatInr(annualSaving)} />/yr
                      </>
                    ) : (
                      <>Or {formatInr(annualCore)}/yr billed annually</>
                    )}
                  </p>
                </>
              ) : (
                <>
                  <p className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                    Custom Quote
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Discussed on onboarding call
                  </p>
                </>
              )}
            </div>
          </div>

          <ul className="mt-5 space-y-2.5 border-t border-border pt-5">
            {CORE_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-5 text-foreground/90">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <TrackedCtaLink
              href="/owner/signup"
              event="cta_get_turf_online"
              location="pricing_core"
              size="lg"
              className="min-h-12 flex-1 rounded-xl bg-primary px-6 text-primary-foreground hover:bg-primary/90"
            >
              Launch My Turf <ArrowRight className="size-4" aria-hidden />
            </TrackedCtaLink>
            <Link
              href="#live-preview"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              Try Demo First
            </Link>
          </div>
        </article>

        {/* Right Stack: Growth Alerts Add-on + DFY Launch Pack */}
        <div className="flex flex-col gap-5">
          <article className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <BellRing className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                    Optional Add-on
                  </p>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    Growth Alerts Add-on
                  </h3>
                </div>
              </div>
              {showPricing ? (
                <p className="font-display text-xl font-bold tabular-nums text-foreground">
                  +{formatInr(addonMonthly)}
                  <span className="text-xs font-medium text-muted-foreground">/mo</span>
                </p>
              ) : (
                <span className="rounded-full border border-border bg-secondary px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  Custom
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Automated post-match Google Review WhatsApp pings 30 minutes after checkout plus custom alert templates to grow 5-star reviews automatically.
            </p>
          </article>

          <article className="rounded-2xl border border-border bg-secondary/45 p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                <Sparkles className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Done-For-You (DFY)
                </p>
                <h3 className="font-display text-lg font-bold text-foreground">
                  Launch Pack Onboarding
                </h3>
              </div>
            </div>
            <ul className="mt-3.5 space-y-2">
              {DFY_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs leading-5 text-foreground/85">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <WhatsAppActionButton
              href={dfyWaUrl}
              location="pricing_dfy"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
            >
              <MessageCircle className="size-4 text-primary" aria-hidden />
              Ask About DFY Setup on WhatsApp
            </WhatsAppActionButton>
          </article>
        </div>
      </div>

      {/* Custom Quote / Multi-Turf / Zero-Fixed-Cost Banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-background p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="size-5" aria-hidden />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
              Prefer per-booking pricing or manage multiple turfs?
            </h3>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground sm:text-sm">
              Get a custom quote for multi-branch chains, academies, or zero-fixed-cost arrangements.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setQuoteOpen(true)}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground sm:w-auto"
        >
          Get a Custom Quote <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>

      {/* Lightweight Custom Quote Modal */}
      {quoteOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-quote-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Custom Plan
                </p>
                <h3 id="custom-quote-title" className="mt-1 font-display text-lg font-bold text-foreground">
                  Get a Custom Quote
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteOpen(false)}
                aria-label="Close custom quote dialog"
                className="grid size-10 place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuoteMode('multi-turf')}
                  className={cn(
                    'min-h-11 rounded-xl border px-3 text-xs font-bold transition-colors',
                    quoteMode === 'multi-turf'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground'
                  )}
                >
                  Multi-Turf Chain
                </button>
                <button
                  type="button"
                  onClick={() => setQuoteMode('per-booking')}
                  className={cn(
                    'min-h-11 rounded-xl border px-3 text-xs font-bold transition-colors',
                    quoteMode === 'per-booking'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground'
                  )}
                >
                  Per-Booking Model
                </button>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">Turf / Brand Name</span>
                <input
                  type="text"
                  value={quoteTurf}
                  onChange={(e) => setQuoteTurf(e.target.value)}
                  placeholder="e.g. Greenlane Arena"
                  className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                />
              </label>

              {quoteMode === 'multi-turf' ? (
                <label className="block">
                  <span className="text-xs font-semibold text-foreground">Number of Courts / Branches</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quoteCourts}
                    onChange={(e) => setQuoteCourts(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  />
                </label>
              ) : null}

              <WhatsAppActionButton
                href={customQuoteWaUrl}
                location="pricing_custom_quote"
                onAfterClick={() => setQuoteOpen(false)}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                <MessageCircle className="size-4" aria-hidden />
                Send Quote Request on WhatsApp
              </WhatsAppActionButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
