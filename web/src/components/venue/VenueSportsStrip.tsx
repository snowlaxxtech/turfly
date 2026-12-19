'use client';

import * as React from 'react';
import { sportName } from '@/lib/domain';
import { SportIconTile } from '@/components/booking/SportIconTile';

export interface VenueSportsStripProps {
  sports: string[];
  courts: Array<{
    sports?: string[] | null;
    supported_sports?: string[] | null;
    sport?: string | null;
  }>;
  bookHref?: string;
  className?: string;
}

/**
 * Playo/Hudle-style interactive "Sports available" strip rendered right below the Hero.
 * Clicking a sport selects it in the booking widget and scrolls straight to live slots.
 */
export function VenueSportsStrip({
  sports,
  courts,
  bookHref = '#book',
  className,
}: VenueSportsStripProps) {
  const [selectedSport, setSelectedSport] = React.useState<string>('');

  const items = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of courts) {
      const list =
        Array.isArray(c.supported_sports) && c.supported_sports.length > 0
          ? c.supported_sports
          : Array.isArray(c.sports) && c.sports.length > 0
            ? c.sports
            : c.sport
              ? [c.sport]
              : [];
      for (const s of list) {
        counts.set(s, (counts.get(s) || 0) + 1);
      }
    }
    const keys = Array.from(new Set([...sports, ...counts.keys()].filter(Boolean)));
    return keys.map((slug) => ({
      slug,
      label: sportName(slug),
      count: counts.get(slug) || 1,
    }));
  }, [sports, courts]);

  if (items.length === 0) return null;

  const handleSelect = (slug: string) => {
    setSelectedSport(slug);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('turfly:select-sport', { detail: { sport: slug } }));
      const target = document.getElementById('book');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (bookHref && bookHref !== '#book') {
        const sep = bookHref.includes('?') ? '&' : '?';
        window.location.href = `${bookHref}${sep}sport=${encodeURIComponent(slug)}`;
      }
    }
  };

  return (
    <section
      aria-label="Sports available at this venue"
      className={className || 'mx-auto max-w-6xl px-3.5 py-3 sm:px-6'}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-75">
          Sports available
        </p>
        <span className="text-[11px] font-medium opacity-70">
          Tap a sport to book
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {items.map((item) => (
          <div key={item.slug} className="sm:min-w-[140px]">
            <SportIconTile
              slug={item.slug}
              label={item.label}
              selected={selectedSport === item.slug}
              openCount={item.count}
              onSelect={() => handleSelect(item.slug)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
