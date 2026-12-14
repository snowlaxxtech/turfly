'use client';

import * as React from 'react';
import { Check, Copy, ExternalLink, FileText, MessageCircle, Moon, RotateCcw, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToolLeadGate } from '@/components/tools/ToolLeadGateModal';
import { escapeHtml, openWatermarkedPdfPrint } from '@/components/tools/WatermarkedPdfSheet';

interface SlotOption {
  hour: number;
  label: string;
  range: string;
  isNight: boolean;
}

const SLOTS: SlotOption[] = Array.from({ length: 17 }, (_, idx) => {
  const hour = 6 + idx; // 6 AM (6) to 10 PM (22 -> 10 PM - 11 PM)
  const formatHour = (h: number) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const display = h % 12 === 0 ? 12 : h % 12;
    return `${display}:00 ${suffix}`;
  };
  return {
    hour,
    label: formatHour(hour),
    range: `${formatHour(hour)} - ${formatHour(hour + 1)}`,
    isNight: hour >= 18,
  };
});

const DEFAULT_SELECTED_HOURS = [18, 19, 20, 21];

const DATE_PRESETS = ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'] as const;

function normalizeBookingUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatRupees(value: string): string {
  const numeric = Number(value.replace(/[^\d]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return '';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    numberingSystem: 'latn',
  }).format(numeric);
}

export default function WhatsAppSlotGenerator() {
  const [turfName, setTurfName] = React.useState('Greenline Turf');
  const [cityArea, setCityArea] = React.useState('Indiranagar, Bengaluru');
  const [sportLabel, setSportLabel] = React.useState('5v5 Football / Box Cricket');
  const [bookingLink, setBookingLink] = React.useState('yourturf.bookturfly.in');
  const [dateLabel, setDateLabel] = React.useState<string>('Today');
  const [dayPrice, setDayPrice] = React.useState('1000');
  const [nightPrice, setNightPrice] = React.useState('1400');
  const [selectedHours, setSelectedHours] = React.useState<number[]>(DEFAULT_SELECTED_HOURS);
  const [copied, setCopied] = React.useState(false);
  const { requireLeadThen, modal } = useToolLeadGate('whatsapp-slot-generator', turfName);

  const toggleHour = (hour: number) => {
    setSelectedHours((prev) =>
      prev.includes(hour) ? prev.filter((item) => item !== hour) : [...prev, hour].sort((a, b) => a - b)
    );
  };

  const selectedSlots = React.useMemo(
    () => SLOTS.filter((slot) => selectedHours.includes(slot.hour)),
    [selectedHours]
  );

  const message = React.useMemo(() => {
    const cleanName = turfName.trim() || 'Your Turf';
    const cleanArea = cityArea.trim();
    const cleanSport = sportLabel.trim();
    const cleanDate = dateLabel.trim() || 'Today';
    const url = normalizeBookingUrl(bookingLink);
    const dayRate = formatRupees(dayPrice);
    const nightRate = formatRupees(nightPrice);

    const header = cleanArea ? `*${cleanName} - ${cleanArea}*` : `*${cleanName}*`;
    const subtitle = cleanSport
      ? `Open slots for *${cleanDate}* (${cleanSport}):`
      : `Open slots for *${cleanDate}*:`;

    const daySlots = selectedSlots.filter((s) => !s.isNight);
    const nightSlots = selectedSlots.filter((s) => s.isNight);

    const lines: string[] = [header, subtitle, ''];

    if (daySlots.length === 0 && nightSlots.length === 0) {
      lines.push('No slots selected yet. Pick open hours on the left to build your message.');
    } else {
      if (daySlots.length > 0) {
        lines.push(dayRate ? `*Morning / Day (${dayRate}/hr):*` : '*Morning / Day:*');
        for (const slot of daySlots) {
          lines.push(`- ${slot.range}`);
        }
        lines.push('');
      }
      if (nightSlots.length > 0) {
        lines.push(nightRate ? `*Evening Floodlights (${nightRate}/hr):*` : '*Evening Floodlights:*');
        for (const slot of nightSlots) {
          lines.push(`- ${slot.range}`);
        }
        lines.push('');
      }
    }

    if (url) {
      lines.push('Book directly (0% commission, instant slot lock):');
      lines.push(url);
    }

    return lines.join('\n').trim();
  }, [turfName, cityArea, sportLabel, bookingLink, dateLabel, dayPrice, nightPrice, selectedSlots]);

  const whatsappShareUrl = React.useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(message)}`,
    [message]
  );

  function handleCopy() {
    requireLeadThen(async () => {
      try {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    }, 'copy WhatsApp message');
  }

  function handleOpenWhatsApp() {
    requireLeadThen(() => {
      window.open(whatsappShareUrl, '_blank', 'noopener,noreferrer');
    }, 'share on WhatsApp');
  }

  function handleDownloadPdf() {
    requireLeadThen(() => {
      openWatermarkedPdfPrint({
        title: `${turfName || 'Your Turf'} - Open Slots (${dateLabel || 'Today'})`,
        subtitle: [cityArea, sportLabel].filter(Boolean).join(' · '),
        bodyHtml: `
          <div class="card">
            <p class="label">Formatted WhatsApp Broadcast & Counter Sheet</p>
            <pre style="white-space:pre-wrap;font-family:system-ui,sans-serif;font-size:13px;line-height:1.65;margin:10px 0 0;color:#0F172A;">${escapeHtml(message)}</pre>
          </div>
        `,
      });
    }, 'download PDF sheet');
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      {/* Left: Form & Slot Picker */}
      <div className="rounded-3xl border border-border bg-card p-4 shadow-sm min-[375px]:p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
              1. Turf details & pricing
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Everything updates live in your browser. Nothing is uploaded or stored.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTurfName('Greenline Turf');
              setCityArea('Indiranagar, Bengaluru');
              setSportLabel('5v5 Football / Box Cricket');
              setBookingLink('yourturf.bookturfly.in');
              setDateLabel('Today');
              setDayPrice('1000');
              setNightPrice('1400');
              setSelectedHours(DEFAULT_SELECTED_HOURS);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Reset sample
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Turf name</span>
            <input
              type="text"
              value={turfName}
              onChange={(e) => setTurfName(e.target.value)}
              placeholder="e.g. Greenline Turf"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">City / Area</span>
            <input
              type="text"
              value={cityArea}
              onChange={(e) => setCityArea(e.target.value)}
              placeholder="e.g. Baner, Pune"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Booking link</span>
            <input
              type="text"
              value={bookingLink}
              onChange={(e) => setBookingLink(e.target.value)}
              placeholder="yourturf.bookturfly.in"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Sport / Court (optional)</span>
            <input
              type="text"
              value={sportLabel}
              onChange={(e) => setSportLabel(e.target.value)}
              placeholder="e.g. 5v5 Football / Box Cricket"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Day rate (6 AM - 6 PM, INR/hr)</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="50"
              value={dayPrice}
              onChange={(e) => setDayPrice(e.target.value)}
              placeholder="1000"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Floodlight rate (6 PM - 11 PM, INR/hr)</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="50"
              value={nightPrice}
              onChange={(e) => setNightPrice(e.target.value)}
              placeholder="1400"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
        </div>

        {/* Date Label */}
        <div className="mt-6 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">Day label</span>
            <div className="flex flex-wrap gap-1.5">
              {DATE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDateLabel(preset)}
                  className={cn(
                    'min-h-11 rounded-full border px-3 text-xs font-semibold transition-colors sm:min-h-9',
                    dateLabel === preset
                      ? 'border-[#042016] bg-[#042016] text-[#C8F169]'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            aria-label="Custom day label"
            value={dateLabel}
            onChange={(e) => setDateLabel(e.target.value)}
            placeholder="e.g. Today, Fri 29 Nov"
            className="mt-2.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Slot Selector Grid */}
        <div className="mt-6 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
                2. Tap open slots (6 AM - 11 PM)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {selectedHours.length} {selectedHours.length === 1 ? 'slot' : 'slots'} selected
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedHours([6, 7, 8, 9])}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-9 sm:px-2.5"
              >
                Morning
              </button>
              <button
                type="button"
                onClick={() => setSelectedHours([18, 19, 20, 21, 22])}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-9 sm:px-2.5"
              >
                Evening prime
              </button>
              <button
                type="button"
                onClick={() => setSelectedHours(SLOTS.map((s) => s.hour))}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-9 sm:px-2.5"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSelectedHours([])}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-9 sm:px-2.5"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SLOTS.map((slot) => {
              const active = selectedHours.includes(slot.hour);
              return (
                <button
                  key={slot.hour}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleHour(slot.hour)}
                  className={cn(
                    'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors',
                    active
                      ? 'border-[#042016] bg-[#042016] text-white'
                      : 'border-border bg-background text-foreground hover:border-primary/50 hover:bg-secondary/60'
                  )}
                >
                  <span className="truncate">{slot.label}</span>
                  {slot.isNight ? (
                    <Moon className={cn('size-3.5 shrink-0', active ? 'text-[#C8F169]' : 'text-muted-foreground')} aria-hidden />
                  ) : (
                    <Sun className={cn('size-3.5 shrink-0', active ? 'text-[#C8F169]' : 'text-muted-foreground')} aria-hidden />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Live WhatsApp Preview */}
      <div className="rounded-3xl border border-border bg-[#042016] p-4 text-[#FAF8F4] shadow-sm min-[375px]:p-6 sm:p-7 lg:sticky lg:top-24">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-[#C8F169] text-[#042016]">
              <MessageCircle className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-white">WhatsApp preview</h2>
              <p className="text-[11px] text-[#FAF8F4]/65">Ready to paste in captain groups or broadcast lists</p>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-[#FAF8F4] p-4 text-[#0F1F18]">
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">{message}</pre>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#C8F169] px-4 text-sm font-semibold text-[#042016] transition-colors hover:bg-[#d7f688]"
          >
            {copied ? (
              <>
                <Check className="size-4" aria-hidden /> Copied!
              </>
            ) : (
              <>
                <Copy className="size-4" aria-hidden /> Copy message
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenWhatsApp}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15"
          >
            Open in WhatsApp <ExternalLink className="size-4" aria-hidden />
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-4 text-xs font-bold text-white transition-colors hover:bg-white/12"
        >
          <FileText className="size-4 text-[#C8F169]" aria-hidden /> Download Watermarked PDF Sheet
        </button>

        <p className="mt-4 text-[11px] leading-5 text-[#FAF8F4]/60">
          Tip: Pin your BookTurfly URL in your WhatsApp Business profile description so captains can check live availability anytime without waiting for a reply.
        </p>
      </div>
      {modal}
    </div>
  );
}
