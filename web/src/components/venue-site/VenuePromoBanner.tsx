'use client';

import * as React from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { VenuePromotionalBanner } from '@/lib/domain';
import { cn } from '@/lib/utils';

function dismissalKey(slug: string, title: string): string {
  return `turfly:promo-dismissed:${slug}:${title}`;
}

export function VenuePromoBanner({
  banner,
  venueSlug,
  className,
}: {
  banner: VenuePromotionalBanner;
  venueSlug: string;
  className?: string;
}) {
  const title = banner.title || '';
  const key = dismissalKey(venueSlug, title);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    try {
      setDismissed(window.sessionStorage.getItem(key) === '1');
    } catch {
      setDismissed(false);
    }
  }, [key]);

  if (dismissed || !title) return null;

  const handleDismiss = () => {
    try {
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Dismissal is a convenience; storage can be unavailable in private modes.
    }
    setDismissed(true);
  };

  const cta =
    banner.cta_url && /^https?:\/\//i.test(banner.cta_url) ? banner.cta_url : null;
  const ctaLabel = banner.cta_text || 'Learn more';

  return (
    <div
      role="region"
      aria-label="Venue announcement"
      className={cn(
        'relative border-b border-primary-foreground/15 bg-primary text-primary-foreground',
        className,
      )}
    >
      <div className="container-wide flex items-start gap-3 py-3 pr-12 sm:items-center sm:pr-14">
        {banner.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={banner.image_url}
            alt=""
            className="hidden size-11 shrink-0 rounded-lg object-cover sm:block"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5">{title}</p>
          {banner.subtitle ? (
            <p className="mt-0.5 text-xs leading-5 text-primary-foreground/80">{banner.subtitle}</p>
          ) : null}
        </div>
        {banner.offer_code ? (
          <span className="hidden rounded-full border border-primary-foreground/30 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] sm:inline-flex">
            Code {banner.offer_code}
          </span>
        ) : null}
        {cta ? (
          <a
            href={cta}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-primary-foreground px-3 text-xs font-bold text-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
          >
            {ctaLabel}
            <ArrowRight className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-primary-foreground/80 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
