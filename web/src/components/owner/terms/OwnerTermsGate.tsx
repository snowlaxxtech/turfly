'use client';

import * as React from 'react';
import { ArrowLeft, ArrowRight, Check, FileText, ShieldCheck } from 'lucide-react';
import { OWNER_TERMS_SECTIONS, OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';
import { cn } from '@/lib/utils';

const PART_ONE_COUNT = Math.ceil(OWNER_TERMS_SECTIONS.length / 2);

const PARTS = [
  {
    step: 1 as const,
    kicker: `Step 1 of 2 · Sections 1 to ${PART_ONE_COUNT}`,
    title: 'Your booking website, fees & cancellations',
    summary: 'How BookTurfly hosts your site, your flat venue plan, and your control over pricing and policies.',
    sections: OWNER_TERMS_SECTIONS.slice(0, PART_ONE_COUNT),
  },
  {
    step: 2 as const,
    kicker: `Step 2 of 2 · Sections ${PART_ONE_COUNT + 1} to ${OWNER_TERMS_SECTIONS.length}`,
    title: 'Direct payouts, player data & ground rules',
    summary: 'How payments settle to your bank, ownership of your player list, uptime, and Indian governing law.',
    sections: OWNER_TERMS_SECTIONS.slice(PART_ONE_COUNT),
  },
];

export function OwnerTermsGate({
  onAccept,
  busy = false,
  error = null,
}: {
  onAccept: () => void | Promise<void>;
  busy?: boolean;
  error?: string | null;
}) {
  const [step, setStep] = React.useState<1 | 2>(1);
  const topRef = React.useRef<HTMLDivElement>(null);

  const activePart = step === 1 ? PARTS[0] : PARTS[1];

  const goToStep = (next: 1 | 2) => {
    setStep(next);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      ref={topRef}
      className="scroll-mt-20 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm"
    >
      {/* Header & 2-Step Progress */}
      <header className="border-b border-border bg-secondary/50 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <span className="inline-flex items-center rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-bold text-accent dark:bg-accent/20">
                {activePart.kicker}
              </span>
              <h2 className="mt-1.5 font-display text-lg font-bold leading-snug text-foreground sm:text-xl">
                {activePart.title}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-[13px]">
                {activePart.summary}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-semibold text-muted-foreground">
            v{OWNER_TERMS_VERSION}
          </span>
        </div>

        {/* 2-Part Interactive Step Bar */}
        <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Owner terms parts">
          {PARTS.map((part) => {
            const active = step === part.step;
            const completed = step > part.step;
            return (
              <button
                key={part.step}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => goToStep(part.step)}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-primary bg-card text-foreground shadow-xs'
                    : completed
                      ? 'border-primary/35 bg-primary/10 text-primary'
                      : 'border-border bg-card/60 text-muted-foreground hover:border-primary/40 hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : completed
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground',
                  )}
                >
                  {completed ? <Check className="size-3.5" aria-hidden /> : part.step}
                </span>
                <span className="min-w-0 truncate">
                  Part {part.step}: {part.step === 1 ? 'Site & Fees' : 'Payouts & Data'}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Readable Card Sections (Zero cramped scroll-trap) */}
      <div className="space-y-3 bg-background/60 p-4 sm:space-y-3.5 sm:p-6">
        {activePart.sections.map((section) => (
          <section
            key={section.id}
            id={`owner-terms-${section.id}`}
            className="rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
          >
            <h3 className="font-display text-sm font-bold text-foreground sm:text-[15px]">
              {section.heading}
            </h3>
            <div className="mt-2 space-y-2">
              {section.body.map((paragraph) => (
                <p key={paragraph} className="text-[13px] leading-6 text-muted-foreground sm:text-sm sm:leading-6">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Clear Next / Back / Accept Action Footer */}
      <footer className="border-t border-border bg-card p-4 sm:p-6">
        {error ? (
          <p
            role="alert"
            className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
          >
            {error}
          </p>
        ) : null}

        {step === 1 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-muted-foreground">
              Finished Part 1? Continue to Part 2 to review payouts, data ownership and accept.
            </p>
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:w-auto"
            >
              Next: Part 2 of 2 <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => goToStep(1)}
              disabled={busy}
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              <ArrowLeft className="size-4" aria-hidden /> Back to Part 1
            </button>

            <button
              type="button"
              onClick={() => void onAccept()}
              disabled={busy}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:flex-initial"
            >
              {busy ? (
                <span
                  className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden
                />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
              Accept owner terms &amp; continue
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        )}

        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-[11px] leading-5 text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span>Accepting saves version {OWNER_TERMS_VERSION} on your owner account. Public links:</span>
          <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Terms
          </a>
          <span>·</span>
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Privacy
          </a>
          <span>·</span>
          <a href="/refund" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Refunds
          </a>
        </p>
      </footer>
    </div>
  );
}
