import type { CSSProperties } from 'react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { VenuePageNavItem } from '@/lib/venue-site/pages';
import { venueHomeHref } from '@/lib/venue-site/pages';
import { ShareSheet } from './ShareSheet';

export interface VenueSiteHeaderProps {
  venueName: string;
  logoUrl: string | null;
  preview: boolean;
  canBook: boolean;
  baseHref?: string | null;
  pages?: VenuePageNavItem[];
  bookHref?: string;
  contactHref?: string;
  whatsappGreeting?: string | null;
  shareStyle?: CSSProperties;
  showShare?: boolean;
}

/**
 * Intentionally restrained turf header:
 * - Zero cluttered hamburger dropdowns or theme toggles crowding a phone screen.
 * - Desktop shows at most 3 instant on-page section jumps (Slots, Rates, Location)
 *   so players stay in the booking flow and finish in 3 taps.
 */
export function VenueSiteHeader({
  venueName,
  logoUrl,
  preview,
  canBook,
  baseHref,
  bookHref = '#book',
  contactHref = '#contact',
  whatsappGreeting,
  shareStyle,
  showShare = true,
}: VenueSiteHeaderProps) {
  const homeHref = venueHomeHref(baseHref);
  const quickLinks = [
    ...(canBook ? [{ label: 'Slots', href: bookHref }] : []),
    { label: 'Rates', href: '#pricing' },
    { label: 'Location', href: contactHref },
  ];

  return (
    <header className="site-header sticky top-0 z-40 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="container-wide relative flex h-16 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            <Link
              href={homeHref}
              aria-label={`${venueName} home`}
              className="shrink-0 rounded-[var(--site-radius-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt=""
                width={36}
                height={36}
                className="size-9 shrink-0 rounded-[var(--site-radius-sm)] object-cover"
              />
            </Link>
          ) : (
            <Link
              href={homeHref}
              aria-label={`${venueName} home`}
              className="grid size-9 shrink-0 place-items-center rounded-[var(--site-radius-sm)] bg-primary text-xs font-bold uppercase tracking-wide text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {venueName.trim().slice(0, 2).toUpperCase() || 'TV'}
            </Link>
          )}
          <Link
            href={homeHref}
            className="truncate rounded-lg font-display text-sm font-bold tracking-[-0.01em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-base"
          >
            {venueName}
          </Link>
        </div>

        <nav aria-label="Venue sections" className="hidden items-center gap-1 md:flex">
          {quickLinks.map((item) => (
            <a
              key={item.href + item.label}
              href={item.href}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          {showShare && !preview ? (
            <ShareSheet venueName={venueName} greeting={whatsappGreeting ?? null} themeStyle={shareStyle} />
          ) : null}
          {preview ? (
            <span className="inline-flex h-11 items-center whitespace-nowrap rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground sm:px-4">
              Preview
            </span>
          ) : canBook ? (
            <a href={bookHref} className={cn(buttonVariants({ variant: 'premium', size: 'sm' }), 'h-11 whitespace-nowrap px-3.5 sm:px-4')}>
              Book a slot
            </a>
          ) : (
            <a href={contactHref} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'h-11 whitespace-nowrap px-3.5 sm:px-4')}>
              Contact
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
