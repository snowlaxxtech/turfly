'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SportGlyph({ slug, className }: { slug: string; className?: string }) {
  const key = slug.toLowerCase();
  if (key.includes('cricket')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <rect x="27" y="6" width="8" height="22" rx="3" transform="rotate(35 27 6)" fill="#FDE68A" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M16 32L10 40" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="34" cy="34" r="6" fill="#EF4444" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M30 31C32.5 32.5 34.5 34.5 36 37" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (key.includes('pickle') || key.includes('padel')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <rect x="13" y="7" width="18" height="22" rx="8" transform="rotate(-24 13 7)" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M27 30L33 41" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
        <circle cx="35" cy="18" r="6" fill="#A3E635" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="33.5" cy="17" r="1" fill="#1E293B" />
        <circle cx="36.5" cy="19" r="1" fill="#1E293B" />
      </svg>
    );
  }
  if (key.includes('badminton') || key.includes('tennis')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <ellipse cx="20" cy="18" rx="9" ry="11" transform="rotate(-32 20 18)" fill="#E0F2FE" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M26 26L37 40" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M33 10L41 14L36 20L30 16Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="32" cy="17" r="2.8" fill="#F59E0B" stroke="#1E293B" strokeWidth="1.8" />
      </svg>
    );
  }
  // Default: Football / Multi-sport pitch ball
  return (
    <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
      <circle cx="24" cy="24" r="16" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
      <polygon points="24,15 31,20 28.5,28 19.5,28 17,20" fill="#1E293B" />
      <path d="M24 15V8M31 20L39 17M28.5 28L34 36M19.5 28L14 36M17 20L9 17" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface SportIconTileProps {
  slug: string;
  label: string;
  selected: boolean;
  openCount?: number | null;
  onSelect: () => void;
}

export function SportIconTile({
  slug,
  label,
  selected,
  openCount,
  onSelect,
}: SportIconTileProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'relative flex min-h-[108px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-3.5 text-center transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-2 border-primary bg-primary/[0.09] text-foreground shadow-sm ring-1 ring-primary/20'
          : 'border-border bg-card text-foreground hover:border-primary/45 hover:bg-secondary/40'
      )}
    >
      {selected ? (
        <span className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3 stroke-[3]" aria-hidden />
        </span>
      ) : null}
      <SportGlyph slug={slug} />
      <span className="text-sm font-bold leading-tight text-foreground">{label}</span>
      {typeof openCount === 'number' ? (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums',
            openCount > 0
              ? 'bg-primary/12 text-primary'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {openCount > 0 ? `${openCount} slots open` : 'Check dates'}
        </span>
      ) : null}
    </button>
  );
}
