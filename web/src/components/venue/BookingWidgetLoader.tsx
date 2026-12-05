'use client';

import dynamic from 'next/dynamic';

const BookingWidget = dynamic(() => import('./BookingWidget'), {
  ssr: false,
  loading: () => (
    <div className="rounded-lg border border-border bg-card p-4" aria-busy="true">
      <div className="h-4 w-32 animate-pulse rounded bg-muted" />
      <div className="mt-3 grid grid-cols-4 gap-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="h-11 animate-pulse rounded-md bg-muted/70" />
        ))}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Loading live times...</p>
    </div>
  ),
});

export default BookingWidget;
