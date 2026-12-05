'use client';

import * as React from 'react';
import { ArrowRight, Check, FileText, ScrollText } from 'lucide-react';
import { OWNER_TERMS_SECTIONS, OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';
import { cn } from '@/lib/utils';

export function OwnerTermsGate({
  onAccept,
  busy = false,
  error = null,
}: {
  onAccept: () => void | Promise<void>;
  busy?: boolean;
  error?: string | null;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [progress, setProgress] = React.useState(0);
  const [atBottom, setAtBottom] = React.useState(false);

  const measure = React.useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const max = element.scrollHeight - element.clientHeight;
    if (max <= 8) {
      setProgress(100);
      setAtBottom(true);
      return;
    }
    const ratio = Math.min(1, Math.max(0, element.scrollTop / max));
    setProgress(Math.round(ratio * 100));
    setAtBottom(element.scrollTop >= max - 8);
  }, []);

  React.useEffect(() => {
    measure();
    const element = scrollRef.current;
    if (!element) return;
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm">
      <header className="border-b border-border p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <FileText className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-foreground">Owner terms of service</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Version {OWNER_TERMS_VERSION}. Read all {OWNER_TERMS_SECTIONS.length} sections. The accept
              button appears only after you reach the end of the document.
            </p>
          </div>
        </div>

        <nav aria-label="Terms contents" className="mt-4">
          <p className="text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">Contents</p>
          <ol className="mt-1.5 grid grid-cols-1 gap-1 min-[380px]:grid-cols-2">
            {OWNER_TERMS_SECTIONS.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#owner-terms-${section.id}`}
                  className="flex min-h-9 items-center gap-2 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[9px] font-black text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="truncate">{section.heading.replace(/^\d+\.\s*/, '')}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <div
        ref={scrollRef}
        onScroll={measure}
        tabIndex={0}
        role="region"
        aria-label="Owner terms of service, scroll to the end to accept"
        className="max-h-[48vh] min-h-[16rem] overflow-y-auto overscroll-contain scroll-smooth bg-background px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:max-h-[52vh] sm:px-5"
      >
        <div className="space-y-6 pb-6">
          {OWNER_TERMS_SECTIONS.map((section) => (
            <section
              key={section.id}
              id={`owner-terms-${section.id}`}
              className="scroll-mt-3 border-t border-border pt-5 first:border-0 first:pt-0"
            >
              <h3 className="font-display text-sm font-bold text-foreground">{section.heading}</h3>
              <div className="mt-2 space-y-2">
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="text-[12px] leading-6 text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <footer className="border-t border-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ScrollText className="size-3.5" aria-hidden /> Reading progress
          </span>
          <span className={cn('tabular-nums', atBottom ? 'text-primary' : 'text-muted-foreground')}>
            {progress}%
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] font-semibold text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-3" aria-live="polite">
          {atBottom ? (
            <button
              type="button"
              onClick={() => void onAccept()}
              disabled={busy}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {busy ? (
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
              I have read all {OWNER_TERMS_SECTIONS.length} sections. Accept owner terms
              <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-muted/40 px-3 py-3 text-center text-[11px] font-semibold text-muted-foreground">
              Scroll to the end of the terms to make the accept button available. It is not available yet.
            </p>
          )}
        </div>

        <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">
          Accepting records the terms version and a timestamp on your owner account. You can read the
          public legal pages at{' '}
          <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Terms
          </a>
          ,{' '}
          <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Privacy
          </a>{' '}
          and{' '}
          <a href="/refund" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">
            Refunds
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
