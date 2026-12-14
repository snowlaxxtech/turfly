'use client';

import * as React from 'react';
import { buttonVariants } from '@/components/ui/Button';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import {
  getBookingDockServerState,
  getBookingDockState,
  subscribeBookingDock,
} from './booking-dock-state';

export default function VenueBookingDock({
  fromPricePaise,
  bookHref = '#book',
}: {
  fromPricePaise: number;
  bookHref?: string;
}) {
  const dock = React.useSyncExternalStore(
    subscribeBookingDock,
    getBookingDockState,
    getBookingDockServerState
  );

  // Once a slot is selected (or on step 2/3), MobileBookingBar owns the bottom CTA
  // at z-50 so only one single sticky bar is ever visible on mobile.
  if (dock.phase !== 'browse') return null;

  const safeArea = { paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' };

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
        <a href={bookHref} className={cn(buttonVariants({ variant: 'premium' }), 'h-12 max-w-56 flex-1')}>
          Book a Slot
        </a>
      </div>
    </div>
  );
}
