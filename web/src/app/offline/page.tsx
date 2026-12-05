'use client';

import Link from 'next/link';
import { Home, RotateCcw, WifiOff } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function OfflinePage() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-16">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <WifiOff className="size-6" aria-hidden />
        </div>
        <p className="mt-6 font-mono text-[10px] font-black uppercase tracking-[0.24em] text-primary">
          Offline · no connection
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          You&apos;re offline.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          BookTurfly needs a connection for live availability, prices, bookings and payments. Only
          BookTurfly&apos;s public shell is stored on your device  -  we never save account data, held
          slots, drafts, bookings or payment details for offline use.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Button variant="premium" onClick={() => window.location.reload()}>
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Link href="/" className={cn(buttonVariants({ variant: 'outline' }))}>
            <Home aria-hidden />
            Back home
          </Link>
        </div>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground/80">
          Nothing is booked or paid while you are offline. Reconnect, then retry  -  availability and
          pricing are always confirmed by the venue in real time.
        </p>
      </div>
    </main>
  );
}
