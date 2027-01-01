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

  return (
    <>
      <div
        aria-hidden
        className="bt-progressive-blur-bottom fixed inset-x-0 bottom-0 z-30 h-20 lg:hidden"
      />
      <div
        className="bt-liquid-glass bt-island-morph fixed inset-x-3 bottom-[max(0.55rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[28px] border border-border/75 px-4 py-2.5 lg:hidden"
      >
        <div className="flex items-center justify-between gap-3" style={{ paddingBottom: '0px', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}>
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Slots from</p>
            <p className="font-display text-lg font-semibold tabular-nums text-foreground">
              {formatPaiseToRupees(fromPricePaise)}
              <span className="text-[10px] font-semibold text-muted-foreground">/hr</span>
            </p>
          </div>
          <a href={bookHref} className={cn(buttonVariants({ variant: 'premium' }), 'bt-toggle-squash h-11 max-w-48 flex-1 rounded-full')}>
            Book a Slot
          </a>
        </div>
      </div>
    </>
  );
}
