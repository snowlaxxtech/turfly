'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, LayoutDashboard, Smartphone } from 'lucide-react';
import { LiveTurfSitePreview } from '@/components/home/LiveTurfSitePreview';
import { OwnerConsolePeek } from '@/components/home/OwnerConsolePeek';
import { cn } from '@/lib/utils';

type ShowcaseView = 'player' | 'owner';

const CONSOLE_HIGHLIGHTS = [
  {
    title: 'Walk-ins and online slots in one grid',
    detail: 'Tap a free hour to log a cash walk-in. It locks on your public booking page instantly.',
  },
  {
    title: 'Channel breakdown on every booking',
    detail: 'See how many games came from Google Maps, WhatsApp captain groups, or Instagram bio.',
  },
  {
    title: 'Direct bank payouts via Razorpay',
    detail: 'UPI and card payments go straight into your merchant account, with Pay at Venue fallback.',
  },
];

export function HomeInteractiveShowcase() {
  const [view, setView] = React.useState<ShowcaseView>('player');
  const [turfName, setTurfName] = React.useState('Greenlane Turf');

  return (
    <div>
      {/* Unified Player View vs Owner Console Segmented Toggle */}
      <div className="mx-auto mb-6 flex max-w-md justify-center sm:mb-8">
        <div
          role="tablist"
          aria-label="Interactive product preview mode"
          className="grid w-full grid-cols-2 rounded-2xl border border-border bg-secondary p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'player'}
            onClick={() => setView('player')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm',
              view === 'player'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Smartphone className="size-4 shrink-0 text-primary" aria-hidden />
            <span>Player View</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === 'owner'}
            onClick={() => setView('owner')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm',
              view === 'owner'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <LayoutDashboard className="size-4 shrink-0 text-primary" aria-hidden />
            <span>Owner Console</span>
          </button>
        </div>
      </div>

      {/* Tab Panel Content */}
      {view === 'player' ? (
        <LiveTurfSitePreview turfName={turfName} onTurfNameChange={setTurfName} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:gap-10">
          <div className="order-2 space-y-5 lg:order-1">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Manage from any phone
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                One desk for {turfName.trim() || 'your turf'}.
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Try tapping <strong className="font-semibold text-foreground">+ Add walk-in</strong>,
                switching to <strong className="font-semibold text-foreground">Sources</strong>, or
                viewing <strong className="font-semibold text-foreground">Payouts</strong> inside the
                live desk.
              </p>
            </div>

            <ul className="space-y-3 border-t border-border pt-4">
              {CONSOLE_HIGHLIGHTS.map((item) => (
                <li key={item.title} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-sm font-semibold">
              <Link
                href="/demo/console"
                className="inline-flex min-h-11 items-center gap-1.5 text-primary hover:underline"
              >
                Open full owner console demo <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              <Link
                href="/demo-website"
                className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
              >
                Explore all 8 themes
              </Link>
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <OwnerConsolePeek turfName={turfName} />
          </div>
        </div>
      )}
    </div>
  );
}
