'use client';

import * as React from 'react';
import { Building2, Clock, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

type RoleView = 'owner' | 'player';

const OWNER_STEPS = [
  {
    step: 'Step 1 · 15 min',
    title: 'Publish your turf link today',
    body: 'Pick your subdomain, courts (including 5v5+5v5 combined 7v7 rules), operating hours up to 2 AM, and day/time price grid. Go live same-day with Pay at Venue.',
  },
  {
    step: 'Step 2 · 2 min OAuth',
    title: 'Connect direct UPI payouts',
    body: 'Link your Razorpay merchant account with OAuth (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate vs 2.0% + GST published standard). KYC runs in parallel while you accept bookings.',
  },
  {
    step: 'Step 3 · Every night',
    title: 'Run gate walk-ins & cash handover',
    body: 'Caretakers log walk-in cash/UPI in 2 taps and scan QR passes with amount-locked balance collection. You receive a nightly reconciliation digest after your 2 AM business-day cutoff.',
  },
];

const PLAYER_STEPS = [
  {
    step: 'Tap 1 · Sport & Court',
    title: 'Open the venue link & pick sport',
    body: 'Players tap your link from Google Maps, Instagram bio, or WhatsApp and choose Football, Box Cricket, Pickleball, or Badminton plus their court in one thumb-zone screen.',
  },
  {
    step: 'Tap 2 · Date & Time',
    title: 'Select hours on live availability',
    body: 'Availability reads straight from Postgres with Morning, Afternoon, Evening, and Late Night (up to 2 AM) filters. Picking consecutive hours totals the exact rate instantly.',
  },
  {
    step: 'Tap 3 · Lock & Share',
    title: '5-minute UPI hold & squad pass',
    body: 'Checkout places a 5-minute atomic hold (with a conditional +2 min extension if uncontested). Players pay 35% advance via GPay, PhonePe, or Paytm, get a QR pass, and rally their squad with live IN/OUT splits.',
  },
];

export function HowItWorksRoleFlow() {
  const [role, setRole] = React.useState<RoleView>('owner');
  const steps = role === 'owner' ? OWNER_STEPS : PLAYER_STEPS;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
            {role === 'owner'
              ? 'How turf owners launch the same day (2-3 hours)'
              : 'What happens when a player taps your link (3 taps)'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {role === 'owner'
              ? 'Start live with Pay at Venue in minutes while your Razorpay merchant KYC finishes in parallel.'
              : 'No app download required. Built for thumb-zone booking on Chrome, Safari, and Instagram in-app browsers.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Choose perspective"
          className="inline-flex w-full shrink-0 rounded-xl border border-border bg-muted/60 p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={role === 'owner'}
            onClick={() => setRole('owner')}
            className={cn(
              'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold transition-all sm:flex-initial',
              role === 'owner'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Building2 className="size-4" aria-hidden />
            For Turf Owners
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'player'}
            onClick={() => setRole('player')}
            className={cn(
              'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold transition-all sm:flex-initial',
              role === 'player'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Users className="size-4" aria-hidden />
            For Players
          </button>
        </div>
      </div>

      <div className="grid gap-6 border-t border-border pt-8 md:grid-cols-3">
        {steps.map((item) => (
          <div key={item.title} className="rounded-2xl border border-border bg-card p-5 shadow-xs">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
              {role === 'owner' ? <Clock className="size-3" aria-hidden /> : <Smartphone className="size-3" aria-hidden />}
              {item.step}
            </p>
            <h3 className="mt-3 font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              {item.title}
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-3.5 rounded-2xl border border-primary/25 bg-card p-6">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div>
          <h3 className="font-display text-base font-semibold text-foreground">
            Why double-booking is blocked at the database level
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            Every 5-minute active hold, 6-minute UPI verification window, and confirmed booking lives in Postgres with
            time-range exclusion constraints and combined-pitch locks (5v5 + 5v5 to 7v7). If two teams tap Friday 8:00
            PM at the exact same millisecond, one succeeds and the other sees open alternative times immediately.
          </p>
        </div>
      </div>
    </div>
  );
}
