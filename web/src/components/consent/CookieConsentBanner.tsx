'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Cookie, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConsent } from '@/components/consent/ConsentProvider';

const SUPPRESSED_PREFIXES = [
  '/login',
  '/signup',
  '/owner/login',
  '/owner/signup',
  '/owner/register',
  '/owner/terms',
  '/owner/forgot-password',
  '/owner/reset-password',
  '/owner/verify-email',
  '/owner/verify-mobile',
  '/checkout',
  '/t/',
  '/b/',
  '/pass/',
];

function isSuppressedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return SUPPRESSED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`),
  );
}

function isVenueSubdomainHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.querySelector('[data-venue-archetype]')) return true;
  const host = window.location.hostname.toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) {
    return false;
  }
  const clean = host.replace(/^www\./, '');
  if (clean === 'bookturfly.in' || clean === 'turfly.in') return false;
  return true;
}

export function CookieConsentBanner() {
  const pathname = usePathname();
  const { ready, consent, acceptAnalytics, rejectOptional } = useConsent();
  const [saving, setSaving] = React.useState(false);
  const [onVenueHost, setOnVenueHost] = React.useState(false);

  React.useEffect(() => {
    setOnVenueHost(isVenueSubdomainHost());
  }, [pathname]);

  if (!ready || consent || isSuppressedPath(pathname) || onVenueHost) return null;

  const save = async (action: () => Promise<boolean>) => {
    setSaving(true);
    try {
      await action();
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      aria-label="Cookie choices"
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-2xl rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-[0_20px_50px_-14px_rgba(15,23,42,0.28)] dark:shadow-[0_20px_50px_-14px_rgba(0,0,0,0.7)] md:inset-x-auto md:bottom-[calc(1.25rem+env(safe-area-inset-bottom))] md:left-5 md:right-5 sm:p-4"
    >
      <div className="flex items-start gap-3">
        <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary min-[375px]:grid">
          <Cookie className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">Choose what BookTurfly may remember</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Essential cookies keep sign-in, slot holds and security working. Optional analytics helps us fix slow or broken pages. Nothing is sold.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="min-h-11 flex-1 bg-primary text-primary-foreground hover:bg-primary/90 sm:min-h-10 sm:flex-none sm:px-4"
              onClick={() => save(acceptAnalytics)}
              disabled={saving}
            >
              Accept analytics
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 flex-1 border-border bg-secondary text-foreground hover:bg-muted sm:min-h-10 sm:flex-none sm:px-4"
              onClick={() => save(rejectOptional)}
              disabled={saving}
            >
              Essential only
            </Button>
            <Link
              href="/cookies"
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-foreground/80 underline-offset-4 hover:text-primary hover:underline sm:min-h-10"
            >
              Manage
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-foreground/80 underline-offset-4 hover:text-primary hover:underline sm:min-h-10"
            >
              Privacy notice
            </Link>
          </div>
          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden />
            No advertising trackers. Never shown on checkout, login, or signup screens.
          </p>
        </div>
      </div>
    </aside>
  );
}
