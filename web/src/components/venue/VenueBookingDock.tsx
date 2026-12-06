'use client';

import * as React from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import {
  getBookingDockServerState,
  getBookingDockState,
  subscribeBookingDock,
} from './booking-dock-state';

export default function VenueBookingDock({ fromPricePaise }: { fromPricePaise: number }) {
  const dock = React.useSyncExternalStore(
    subscribeBookingDock,
    getBookingDockState,
    getBookingDockServerState
  );

  if (dock.phase === 'hidden') return null;

  const safeArea = { paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' };

  if (dock.phase === 'browse') {
    return (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 shadow-[0_-10px_28px_-14px_rgba(0,0,0,0.2)] backdrop-blur-md lg:hidden">
        <div className="container-wide flex items-center justify-between gap-3 pt-3" style={safeArea}>
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Slots from</p>
            <p className="font-display text-lg font-semibold tabular-nums text-foreground">
              {formatPaiseToRupees(fromPricePaise)}
              <span className="text-[10px] font-semibold text-muted-foreground">/hr</span>
            </p>
          </div>
          <a href="#book" className={cn(buttonVariants({ variant: 'premium' }), 'h-12 max-w-56 flex-1')}>
            Pick a slot
          </a>
        </div>
      </div>
    );
  }

  function continueToDetails(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    window.dispatchEvent(new CustomEvent('turfly:booking-primary'));
  }

  return (
    <div
      role="region"
      aria-label="Selected slot"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 shadow-[0_-10px_28px_-14px_rgba(0,0,0,0.2)] backdrop-blur-md lg:hidden"
    >
      <div className="container-wide pt-3" style={safeArea}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {dock.dateLabel}
              {dock.courtLabel ? ` · ${dock.courtLabel}` : ''}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
              <Clock className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="truncate tabular-nums">{dock.timeLabel}</span>
            </p>
          </div>
          <p className="shrink-0 font-display text-xl font-semibold tabular-nums text-foreground">{dock.priceLabel}</p>
        </div>
        <a
          href="#booking-details"
          onClick={continueToDetails}
          className={cn(buttonVariants({ variant: 'premium' }), 'mt-2.5 h-12 w-full')}
        >
          {dock.ctaLabel || 'Continue to details'} <ArrowRight aria-hidden />
        </a>
      </div>
    </div>
  );
}
