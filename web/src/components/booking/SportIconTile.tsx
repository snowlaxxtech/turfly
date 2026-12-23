'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SportGlyph({ slug, className }: { slug: string; className?: string }) {
  const key = slug.toLowerCase();
  if (key.includes('swim')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="31" cy="14" r="4" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M12 24C16 20 22 18 28 21L34 25" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M7 31C10.5 28.5 14 28.5 17.5 31C21 33.5 24.5 33.5 28 31C31.5 28.5 35 28.5 38.5 31C40 32 41 32.3 42 32" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M7 38C10.5 35.5 14 35.5 17.5 38C21 40.5 24.5 40.5 28 38C31.5 35.5 35 35.5 38.5 38" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('cricket') || key.includes('bowling')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <rect x="27" y="6" width="8" height="22" rx="3" transform="rotate(35 27 6)" fill="#FDE68A" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M16 32L10 40" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="34" cy="34" r="6" fill="#EF4444" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M30 31C32.5 32.5 34.5 34.5 36 37" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (key.includes('table-tennis') || key.includes('ping')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="22" cy="19" r="11" fill="#EF4444" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M29 27L38 38" stroke="#92400E" strokeWidth="4.2" strokeLinecap="round" />
        <circle cx="36" cy="15" r="4.5" fill="#FDE68A" stroke="#1E293B" strokeWidth="2" />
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
  if (key.includes('badminton') || key.includes('tennis') || key.includes('squash')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <ellipse cx="20" cy="18" rx="9" ry="11" transform="rotate(-32 20 18)" fill="#E0F2FE" stroke="#1E293B" strokeWidth="2.2" />
        <path d="M26 26L37 40" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M33 10L41 14L36 20L30 16Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="32" cy="17" r="2.8" fill="#F59E0B" stroke="#1E293B" strokeWidth="1.8" />
      </svg>
    );
  }
  if (key.includes('basketball')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="24" cy="24" r="16" fill="#FB923C" stroke="#1E293B" strokeWidth="2.3" />
        <path d="M8 24H40M24 8V40" stroke="#1E293B" strokeWidth="2" />
        <path d="M13 13C18 18 18 30 13 35M35 13C30 18 30 30 35 35" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('volleyball') || key.includes('throwball')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="24" cy="24" r="16" fill="#FEF08A" stroke="#1E293B" strokeWidth="2.3" />
        <path d="M24 8C20 16 20 24 24 24M24 24C31 28 36 33 38 30M24 24C16 27 12 31 10 29" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('cue') || key.includes('snooker') || key.includes('billiard') || key === 'pool') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="24" cy="24" r="15" fill="#1E293B" stroke="#0F172A" strokeWidth="2.2" />
        <circle cx="24" cy="21" r="6" fill="#FFFFFF" />
        <path d="M22.5 19.5C22.5 18.6 25.5 18.6 25.5 19.5C25.5 20.5 22.5 21.5 22.5 22.5C22.5 23.4 25.5 23.4 25.5 22.5" stroke="#1E293B" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('archery') || key.includes('shoot') || key.includes('golf') || key.includes('paintball')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="24" cy="24" r="15" fill="#FFFFFF" stroke="#EF4444" strokeWidth="3" />
        <circle cx="24" cy="24" r="9" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="3.5" fill="#EF4444" />
      </svg>
    );
  }
  if (key.includes('football') || key.includes('futsal') || key.includes('soccer')) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
        <circle cx="24" cy="24" r="16" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
        <polygon points="24,15 31,20 28.5,28 19.5,28 17,20" fill="#1E293B" />
        <path d="M24 15V8M31 20L39 17M28.5 28L34 36M19.5 28L14 36M17 20L9 17" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  // Custom / multi-sport / other sports crest
  return (
    <svg viewBox="0 0 48 48" fill="none" className={cn('size-10', className)} aria-hidden>
      <circle cx="24" cy="24" r="15" fill="#ECFDF5" stroke="#0E7A3E" strokeWidth="2.3" />
      <path d="M24 13L27.2 19.8L34.7 20.8L29.2 26L30.6 33.4L24 29.8L17.4 33.4L18.8 26L13.3 20.8L20.8 19.8L24 13Z" fill="#22C55E" stroke="#1E293B" strokeWidth="1.8" strokeLinejoin="round" />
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
