'use client';

import * as React from 'react';
import { Check, Copy, MessageCircle, Minus, Plus, Smartphone, Users } from 'lucide-react';
import {
  buildAskSquadWhatsAppUrl,
  buildCaptainUpiDeepLink,
  CAPTAIN_UPI_STORAGE_KEY,
  usePriceSplit,
} from '@/lib/venue-templates/hooks';
import { buildMatchInviteWhatsAppUrl } from '@/lib/booking/match-invite';
import { cn } from '@/lib/utils';

export interface SquadSplitCardProps {
  mode: 'preview' | 'confirmed' | 'held';
  venueName: string;
  venueUrl: string;
  passUrl?: string | null;
  bookingCode?: string | null;
  totalPriceRupees: number;
  courtName?: string;
  sportLabel?: string;
  statusLabel?: string;
  formattedDate?: string;
  slotTime?: string;
  googleMapsUrl?: string | null;
  slotOptionsLabel?: string;
  defaultPlayers?: number;
  compact?: boolean;
  className?: string;
}

export function SquadSplitCard({
  mode,
  venueName,
  venueUrl,
  passUrl,
  bookingCode,
  totalPriceRupees,
  courtName = 'Court 1',
  sportLabel,
  statusLabel,
  formattedDate = 'Today',
  slotTime = '7:00 PM - 8:00 PM',
  googleMapsUrl,
  slotOptionsLabel,
  defaultPlayers = 10,
  compact = false,
  className,
}: SquadSplitCardProps) {
  const split = usePriceSplit(totalPriceRupees, defaultPlayers);
  const [captainUpi, setCaptainUpi] = React.useState('');
  const [copiedUpi, setCopiedUpi] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(CAPTAIN_UPI_STORAGE_KEY);
      if (saved) setCaptainUpi(saved);
    } catch {
      // Ignore storage access errors in private browsing.
    }
  }, []);

  const handleUpiChange = (value: string) => {
    setCaptainUpi(value);
    if (typeof window === 'undefined') return;
    try {
      if (value.trim()) window.localStorage.setItem(CAPTAIN_UPI_STORAGE_KEY, value.trim());
      else window.localStorage.removeItem(CAPTAIN_UPI_STORAGE_KEY);
    } catch {
      // Ignore storage write errors.
    }
  };

  const upiLink = buildCaptainUpiDeepLink({
    captainUpi,
    perPlayerAmount: split.perPlayerAmount,
    venueName,
  });

  const matchInviteHref = buildMatchInviteWhatsAppUrl({
    venueName,
    formattedDate,
    slotTime,
    courtName,
    sportLabel,
    statusLabel: statusLabel || (mode === 'held' ? 'Slot Held (10-min window)' : 'Slot Confirmed'),
    bookingCode,
    googleMapsUrl,
    totalPriceRupees: split.totalPrice,
    selectedPlayerCount: split.playerCount,
    captainUpi: mode !== 'preview' ? captainUpi : null,
    passUrl,
    venueUrl,
    includeSquadRsvpList: true,
  });

  const askSquadHref = buildAskSquadWhatsAppUrl({
    venueName,
    slotOptionsLabel: slotOptionsLabel || `${slotTime} (${formattedDate})`,
    perPlayerAmount: split.perPlayerAmount,
    venueUrl,
  });

  const copyUpiInstructions = async () => {
    if (!captainUpi.trim()) return;
    const text = `Pay \u20b9${split.perPlayerAmount} for ${venueName} (${slotTime}) via UPI to ${captainUpi.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard blocked.
    }
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card text-foreground',
        compact ? 'p-4' : 'p-5',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-bold text-foreground">Squad split & WhatsApp invite</p>
            <p className="text-[11px] text-muted-foreground">Split the slot cost and rally your team in one tap</p>
          </div>
        </div>
        <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold tabular-nums text-primary">
          {'\u20b9'}{split.totalPrice} total {'\u2192'} {'\u20b9'}{split.perPlayerAmount} / player ({split.playerCount} players)
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {split.presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => split.setPlayers(preset.players)}
            className={cn(
              'min-h-9 rounded-full border px-3 text-[11px] font-semibold transition-colors',
              split.playerCount === preset.players
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
            )}
          >
            {preset.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1 rounded-full border border-border bg-background px-1.5 py-0.5">
          <button
            type="button"
            onClick={split.decrement}
            disabled={split.playerCount <= 2}
            aria-label="Decrease players"
            className="grid size-8 place-items-center rounded-full text-foreground hover:bg-muted disabled:opacity-40"
          >
            <Minus className="size-3.5" aria-hidden />
          </button>
          <span className="min-w-10 text-center text-xs font-bold tabular-nums">{split.playerCount}</span>
          <button
            type="button"
            onClick={split.increment}
            disabled={split.playerCount >= 24}
            aria-label="Increase players"
            className="grid size-8 place-items-center rounded-full text-foreground hover:bg-muted disabled:opacity-40"
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>

      {mode !== 'preview' ? (
        <div className="mt-4 rounded-xl border border-border bg-background p-3.5">
          <label className="block">
            <span className="text-[11px] font-semibold text-foreground">
              Collecting from friends? Enter your personal UPI ID (optional, saved only on your phone)
            </span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={captainUpi}
                onChange={(event) => handleUpiChange(event.target.value)}
                placeholder="yourname@okaxis or 9876543210@ybl"
                className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
              />
              {captainUpi.trim() ? (
                <button
                  type="button"
                  onClick={copyUpiInstructions}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                >
                  {copiedUpi ? <Check className="size-3.5 text-primary" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copiedUpi ? 'Copied' : 'Copy UPI'}
                </button>
              ) : null}
            </div>
          </label>
          {upiLink ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <a
                href={upiLink}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <Smartphone className="size-3.5" aria-hidden /> Test UPI share link ({'\u20b9'}{split.perPlayerAmount})
              </a>
            </div>
          ) : null}
          <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
            Peer-to-peer helper for your squad; BookTurfly does not process squad splits.
          </p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {mode === 'preview' ? (
          <a
            href={askSquadHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <MessageCircle className="size-4" aria-hidden />
            Ask Squad on WhatsApp First
          </a>
        ) : (
          <a
            href={matchInviteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <MessageCircle className="size-4" aria-hidden />
            Share Match Invite on WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
