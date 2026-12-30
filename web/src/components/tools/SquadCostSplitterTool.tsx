'use client';

import * as React from 'react';
import { Check, Copy, FileText, MessageCircle, Minus, Plus, Smartphone, Users } from 'lucide-react';
import { buildCaptainUpiDeepLink } from '@/lib/venue-templates/hooks';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { useToolLeadGate } from '@/components/tools/ToolLeadGateModal';
import { escapeHtml, openWatermarkedPdfPrint } from '@/components/tools/WatermarkedPdfSheet';

export function SquadCostSplitterTool() {
  const [venueName, setVenueName] = React.useState('Greenlane Turf');
  const [slotCost, setSlotCost] = React.useState(1600);
  const [extrasCost, setExtrasCost] = React.useState(200);
  const [players, setPlayers] = React.useState(10);
  const [matchTime, setMatchTime] = React.useState('Tonight · 8:00 PM - 9:00 PM');
  const [captainUpi, setCaptainUpi] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const { requireLeadThen, modal } = useToolLeadGate('squad-cost-splitter', venueName);

  const totalCost = Math.max(0, Math.round((Number(slotCost) || 0) + (Number(extrasCost) || 0)));
  const safePlayers = Math.max(2, Math.min(24, Math.round(players || 10)));
  const perPlayer = totalCost > 0 ? Math.ceil(totalCost / safePlayers) : 0;

  const upiLink = buildCaptainUpiDeepLink({
    captainUpi,
    perPlayerAmount: perPlayer,
    venueName: venueName || 'Turf Match',
  });

  const shareMessage = React.useMemo(() => {
    const lines = [
      `⚽ *SQUAD SPLIT - ${(venueName || 'MATCH NIGHT').toUpperCase()}*`,
      `⏰ *Slot:* ${matchTime || 'Tonight'}`,
      `💰 *Total:* ₹${totalCost.toLocaleString('en-IN')} (${safePlayers} players)`,
      `👤 *Per Player:* ₹${perPlayer.toLocaleString('en-IN')}`,
      captainUpi.trim() ? `📲 *Pay Captain UPI:* ${captainUpi.trim()} (₹${perPlayer})` : '',
      '',
      'Split calculated free on BookTurfly.in',
    ].filter(Boolean);
    return lines.join('\n');
  }, [captainUpi, matchTime, perPlayer, safePlayers, totalCost, venueName]);

  const copySummary = () => {
    requireLeadThen(async () => {
      try {
        await navigator.clipboard.writeText(shareMessage);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Clipboard blocked.
      }
    }, 'copy split card');
  };

  const shareWhatsApp = () => {
    requireLeadThen(() => {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank', 'noopener,noreferrer');
    }, 'share on WhatsApp');
  };

  const downloadPdf = () => {
    requireLeadThen(() => {
      openWatermarkedPdfPrint({
        title: `Squad Cost Split - ${venueName || 'Match Night'}`,
        subtitle: matchTime || 'Tonight',
        bodyHtml: `
          <div class="grid-3">
            <div class="card"><p class="label">Total Match Cost</p><p class="value">₹${totalCost.toLocaleString('en-IN')}</p></div>
            <div class="card"><p class="label">Squad Size</p><p class="value">${safePlayers} Players</p></div>
            <div class="card"><p class="label">Per Player Share</p><p class="value" style="color:#14532D;">₹${perPlayer.toLocaleString('en-IN')}</p></div>
          </div>
          <div class="card" style="margin-top:14px;">
            <p class="label">WhatsApp Split Card</p>
            <pre style="white-space:pre-wrap;font-family:system-ui,sans-serif;font-size:13px;line-height:1.6;margin:8px 0 0;color:#0F172A;">${escapeHtml(shareMessage)}</pre>
          </div>
        `,
      });
    }, 'download PDF sheet');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Turf / Venue name
            </span>
            <input
              type="text"
              value={venueName}
              onChange={(event) => setVenueName(event.target.value)}
              maxLength={80}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Match time
            </span>
            <input
              type="text"
              value={matchTime}
              onChange={(event) => setMatchTime(event.target.value)}
              maxLength={80}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Turf slot cost (₹)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              value={slotCost}
              onChange={(event) => setSlotCost(Number(event.target.value) || 0)}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base font-bold text-foreground sm:text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Ball / water / bibs extras (₹)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={50}
              value={extrasCost}
              onChange={(event) => setExtrasCost(Number(event.target.value) || 0)}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base font-bold text-foreground sm:text-sm"
            />
          </label>
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Squad size ({safePlayers} players)
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {[6, 10, 12, 14, 16].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPlayers(preset)}
                className={`min-h-11 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  safePlayers === preset
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {preset} players
              </button>
            ))}
            <div className="ms-auto flex items-center gap-1 rounded-full border border-border bg-background p-1">
              <button
                type="button"
                aria-label="Decrease players"
                onClick={() => setPlayers(Math.max(2, safePlayers - 1))}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <span className="min-w-8 text-center text-sm font-bold tabular-nums">{safePlayers}</span>
              <button
                type="button"
                aria-label="Increase players"
                onClick={() => setPlayers(Math.min(24, safePlayers + 1))}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Captain UPI ID (optional, never leaves your browser)
          </span>
          <input
            type="text"
            value={captainUpi}
            onChange={(event) => setCaptainUpi(event.target.value)}
            placeholder="captain@okaxis or 9876543210@ybl"
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
          />
        </label>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-border bg-[#0b130e] p-6 text-white shadow-xl">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#c9f16c]">
            <Users className="size-3.5" aria-hidden /> Per-Player Share
          </p>
          <p className="mt-3 font-display text-5xl font-extrabold tabular-nums tracking-tight text-white">
            <NumberOdometer value={`₹${perPlayer.toLocaleString('en-IN')}`} />
            <span className="ms-2 text-base font-medium text-white/60">/ player</span>
          </p>
          <p className="mt-2 text-xs text-white/70">
            Total <NumberOdometer value={`₹${totalCost.toLocaleString('en-IN')}`} /> split across {safePlayers} teammates (rounded up to nearest ₹1).
          </p>

          <pre className="mt-5 whitespace-pre-wrap rounded-xl border border-white/10 bg-white/[0.05] p-3.5 font-sans text-xs leading-6 text-white/85">
            {shareMessage}
          </pre>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={shareWhatsApp}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white hover:opacity-95"
          >
            <MessageCircle className="size-4" aria-hidden /> Share Split on WhatsApp
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white"
            >
              {copied ? <Check className="size-3.5 text-[#c9f16c]" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? 'Copied' : 'Copy text'}
            </button>
            <button
              type="button"
              onClick={downloadPdf}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white"
            >
              <FileText className="size-3.5 text-[#c9f16c]" aria-hidden /> PDF Sheet
            </button>
          </div>
          {upiLink ? (
            <a
              href={upiLink}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#c9f16c] px-3 text-xs font-extrabold text-[#0b160d]"
            >
              <Smartphone className="size-3.5" aria-hidden /> Test Captain UPI Pay
            </a>
          ) : null}
        </div>
      </div>
      {modal}
    </div>
  );
}
