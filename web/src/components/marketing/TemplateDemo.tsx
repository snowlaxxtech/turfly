'use client';

import * as React from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  IndianRupee,
  Lock,
  Moon,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { SportIcon } from '@/components/icons/SportIcon';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';
import { formatInr } from '@/lib/site-config';
import { SITE_PALETTES } from '@/lib/venue-site/registry';
import { SITE_PALETTE_IDS, type SitePalette } from '@/lib/venue-site/types';
import { TEMPLATE_SHOWCASE } from './template-data';

type DemoLabels = {
  demo: string;
  sample: string;
  sampleData: string;
  light: string;
  dark: string;
  pause: string;
  play: string;
  palette: string;
  template: string;
  illustrative: string;
  realData: string;
};

const DEFAULT_LABELS: DemoLabels = {
  demo: 'Live template demo',
  sample: 'Sample',
  sampleData: 'Sample data',
  light: 'Show light preview',
  dark: 'Show dark preview',
  pause: 'Pause template cycling',
  play: 'Play template cycling',
  palette: 'Palette',
  template: 'Template',
  illustrative: 'Illustrative template preview. No real venue or customer data.',
  realData: 'Real availability, real prices, owner-controlled content.',
};

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function StatusGlyph() {
  return (
    <>
      <span className="phone-signal" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="phone-5g">5G</span>
      <span className="phone-battery" aria-hidden>
        <i />
      </span>
    </>
  );
}

function Shell({
  children,
  dark,
  palette,
  label = 'Sample turf website preview',
}: {
  children: React.ReactNode;
  dark: boolean;
  palette: SitePalette;
  label?: string;
}) {
  const colors = dark ? palette.dark : palette.light;
  return (
    <div className="phone-stage">
      <div className="phone-glow" style={{ background: colors.accent }} aria-hidden />
      <div className="phone-float">
        <div
          className="phone-device"
          role="img"
          aria-label={label}
          style={{
            '--demo-accent': colors.accent,
            '--demo-accent-foreground': colors.accentForeground,
            '--demo-primary': colors.primary,
            '--demo-primary-foreground': colors.primaryForeground,
            '--demo-bg': colors.background,
            '--demo-fg': colors.foreground,
            '--demo-surface': colors.surface,
            '--demo-surface-fg': colors.surfaceForeground,
            '--demo-muted': colors.mutedForeground,
            '--demo-border': colors.border,
          } as React.CSSProperties}
        >
          <span className="phone-side phone-side-silent" aria-hidden />
          <span className="phone-side phone-side-volume-up" aria-hidden />
          <span className="phone-side phone-side-volume-down" aria-hidden />
          <span className="phone-side phone-side-power" aria-hidden />
          <div className="phone-screen">
            <div className="phone-status" aria-hidden>
              <span className="phone-time">9:41</span>
              <span className="phone-status-right">
                <StatusGlyph />
              </span>
            </div>
            <span className="phone-island" aria-hidden />
            <div className="phone-url" aria-hidden>
              <Lock className="size-2.5" />
              <span className="truncate">greenlane.bookturfly.in</span>
              <span className="phone-sample">Sample</span>
            </div>
            <div className="phone-scroll no-scrollbar">{children}</div>
            <div className="phone-bookbar">
              <div className="phone-bookbar-price">
                <span>From</span>
                <strong>{formatInr(1200)}</strong>
              </div>
              <span className="phone-cta">Book a slot</span>
              <span className="phone-powered">Powered by BookTurfly</span>
            </div>
            <span className="phone-home" aria-hidden />
            <span className="phone-reflection" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniHeader({ dark }: { dark: boolean }) {
  return (
    <div className="flex items-center justify-between px-4 pt-4">
      <span className={cn('font-display text-sm font-bold tracking-[-0.04em]', dark ? 'text-white' : 'text-[#17211b]')}>
        BookTurfly
      </span>
      <span className={cn('rounded-full px-2 py-1 text-[8px] font-bold', dark ? 'bg-white/10 text-white/70' : 'bg-[#17211b]/5 text-[#5d685f]')}>
        Book now
      </span>
    </div>
  );
}

function OpenPill({ dark }: { dark: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[8px] font-bold', dark ? 'border-white/15 bg-white/[0.06] text-white/70' : 'border-[#1e5b43]/20 bg-white/60 text-[#1e5b43]')}>
      <span className="phone-live-dot" aria-hidden /> Open now
    </span>
  );
}

function MiniSlotChart({ dark, active = 5 }: { dark: boolean; active?: number }) {
  const bars = [38, 62, 48, 76, 58, 92, 70, 54, 82, 44, 66, 36];
  return (
    <div className={cn('mini-chart', dark && 'is-dark')} aria-hidden>
      {bars.map((height, index) => (
        <span
          key={index}
          className={cn('mini-chart-bar', index === active && 'is-active', index % 4 === 2 && 'is-peak')}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
}

function Stadium({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className="relative overflow-hidden px-4 pb-12 pt-4">
        <div className={cn('absolute inset-0', dark ? 'bg-[#07140e]' : 'bg-[#e7eee1]')} aria-hidden />
        <div className="pitch-pattern absolute inset-0 opacity-70" aria-hidden />
        <div className="absolute -right-8 top-8 size-32 rounded-full bg-[var(--demo-accent)] opacity-25 blur-2xl" aria-hidden />
        <div className="relative">
          <MiniHeader dark={dark} />
          <div className="relative mt-7">
            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[var(--demo-accent)]">Floodlit football</p>
            <p className="mt-2 font-display text-3xl font-bold leading-[0.92] tracking-[-0.06em] text-white">
              Own the
              <br />
              night game.
            </p>
            <div className="mt-3 flex gap-1.5">
              <OpenPill dark={dark} />
              <span className={cn('rounded-full border px-2 py-1 text-[8px] font-bold', dark ? 'border-white/15 bg-white/[0.06] text-white/70' : 'border-[#1e5b43]/20 bg-white/60 text-[#1e5b43]')}>
                From {formatInr(1200)}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="relative -mt-8 px-3">
        <div className={cn('rounded-xl border p-3 shadow-xl', dark ? 'border-white/10 bg-[#15201a]' : 'border-[#d8dfd2] bg-white')}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-[#5d685f]">Friday / 14 Nov</p>
              <p className={cn('mt-1 text-xs font-bold', dark ? 'text-white' : 'text-[#17211b]')}>
                Court 02 <span className="font-normal opacity-55">/ 5v5</span>
              </p>
            </div>
            <span className="rounded-lg bg-[var(--demo-accent)] px-2 py-1.5 text-[8px] font-black text-[var(--demo-accent-foreground)]">7:00 PM</span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {['6 PM', '7 PM', '8 PM', '9 PM'].map((time, index) => (
              <span key={time} className={cn('rounded-md border py-2 text-center text-[8px] font-bold', index === 1 ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-foreground)]' : dark ? 'border-white/10 text-white/60' : 'border-[#e5e9e1] text-[#5d685f]')}>
                {time}
              </span>
            ))}
          </div>
          <button type="button" tabIndex={-1} className="mt-3 flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-[#17211b] text-[9px] font-bold text-white">
            Continue <ArrowRight className="size-3" aria-hidden />
          </button>
        </div>
      </div>
      <div className="px-3 pb-4 pt-3">
        <div className={cn('rounded-xl border p-3', dark ? 'border-white/10 bg-white/[0.04]' : 'border-[#d8dfd2] bg-white/70')}>
          <div className="flex items-center justify-between">
            <p className={cn('text-[8px] font-bold uppercase tracking-[0.14em]', dark ? 'text-white/50' : 'text-[#5d685f]')}>Night pulse</p>
            <p className="text-[8px] font-bold text-[var(--demo-accent)]">6 open</p>
          </div>
          <MiniSlotChart dark={dark} active={5} />
        </div>
      </div>
    </Shell>
  );
}

function Fresh({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className={cn('flex min-h-full flex-col px-4 pb-4 pt-4', dark ? 'bg-[#0f1613]' : 'bg-[#f5f2ea]')}>
        <MiniHeader dark={dark} />
        <div className={cn('relative mt-4 overflow-hidden rounded-t-[6rem] rounded-b-2xl px-4 pb-10 pt-10 text-center', dark ? 'bg-[#153b2b]' : 'bg-[var(--demo-primary)]')}>
          <div className="absolute inset-0 opacity-20 pitch-pattern" aria-hidden />
          <p className="relative text-[8px] font-bold uppercase tracking-[0.18em] text-white/60">Green Lane / Chennai</p>
          <p className="relative mt-2 font-display text-2xl font-bold leading-none text-white">
            A better
            <br />
            <span className="font-serif italic">matchday.</span>
          </p>
        </div>
        <div className={cn('relative -mt-5 mx-2 flex items-center gap-2 rounded-xl border p-2 shadow-lg', dark ? 'border-white/10 bg-[#16241d]' : 'border-[#d8dfd2] bg-white')}>
          <span className="grid size-7 place-items-center rounded-lg bg-[#e7efe4] text-[#1e5b43]">
            <SportIcon name="cricket" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn('text-[9px] font-bold', dark ? 'text-white' : 'text-[#17211b]')}>Box cricket</p>
            <p className="text-[8px] text-[#5d685f]">Fri, 14 Nov</p>
          </div>
          <span className="text-[9px] font-black text-[#1e5b43]">7:00 PM</span>
        </div>
        <div className="mt-4 flex gap-1.5 overflow-hidden">
          {['11', '12', '13', '14', '15'].map((day, index) => (
            <span key={day} className={cn('flex min-w-0 flex-1 flex-col items-center rounded-lg border py-2', index === 3 ? 'border-[var(--demo-primary)] bg-[var(--demo-primary)] text-[var(--demo-primary-foreground)]' : dark ? 'border-white/10 text-white/60' : 'border-[#ded7c9] text-[#5d685f]')}>
              <span className="text-[8px] font-bold">Nov</span>
              <span className="mt-0.5 text-sm font-black">{day}</span>
              <span className={cn('mt-1 h-1 w-4 rounded-full', index === 2 ? 'bg-amber-400' : index === 4 ? 'bg-[#1e5b43]/30' : 'bg-current/25')} aria-hidden />
            </span>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <span className="rounded-lg border border-[#1e5b43]/25 bg-[#e7efe4] px-2 py-2 text-[8px] font-bold text-[#1e5b43]">
            6:00 PM <span className="block text-[7px] font-semibold opacity-60">{formatInr(1200)}</span>
          </span>
          <span className={cn('rounded-lg border px-2 py-2 text-[8px] font-bold', dark ? 'border-white/10 text-white/50' : 'border-[#ded7c9] text-[#5d685f]')}>
            7:00 PM <span className="block text-[7px] font-semibold opacity-60">Booked</span>
          </span>
        </div>
        <div className={cn('mt-3 rounded-xl border p-2.5', dark ? 'border-white/10 bg-white/[0.04]' : 'border-[#ded7c9] bg-white/70')}>
          <div className="flex items-center justify-between">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#5d685f]">Availability</p>
            <p className="text-[8px] font-bold text-[#1e5b43]">7 open</p>
          </div>
          <MiniSlotChart dark={dark} active={4} />
        </div>
        <div className={cn('mt-auto flex items-center justify-between border-t pt-2 text-[7px] font-semibold', dark ? 'border-white/10 text-white/45' : 'border-[#ded7c9] text-[#5d685f]')}>
          <span>Floodlights / Parking / 2 courts</span>
          <span>Open until 11 pm</span>
        </div>
      </div>
    </Shell>
  );
}

function BigType({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className={cn('relative flex min-h-full flex-col overflow-hidden px-4 pb-4 pt-4', dark ? 'bg-[#121b16]' : 'bg-[#e9e3d5]')}>
        <div className="pitch-pattern absolute inset-x-4 top-16 h-44 rounded-2xl opacity-50" aria-hidden />
        <MiniHeader dark={dark} />
        <div className="relative mt-14">
          <p className={cn('text-[8px] font-bold uppercase tracking-[0.2em]', dark ? 'text-white/60' : 'text-[#5d685f]')}>The ground is yours</p>
          <p className={cn('mt-2 font-display text-[3.7rem] font-bold leading-[0.78] tracking-[-0.08em]', dark ? 'text-white' : 'text-[#17211b]')}>
            PLAY
            <br />
            BIG.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-[var(--demo-accent)] px-2.5 py-1 text-[8px] font-black text-[var(--demo-accent-foreground)]">Open now</span>
            <span className={cn('rounded-full border px-2.5 py-1 text-[8px] font-bold', dark ? 'border-white/20 text-white/70' : 'border-[#17211b]/20 text-[#17211b]')}>From {formatInr(1200)}</span>
            <span className={cn('rounded-full border px-2.5 py-1 text-[8px] font-bold', dark ? 'border-white/20 text-white/70' : 'border-[#17211b]/20 text-[#17211b]')}>5 sports</span>
          </div>
        </div>
        <div className={cn('relative mt-auto rounded-xl border p-3 backdrop-blur', dark ? 'border-white/10 bg-white/[0.06]' : 'border-[#17211b]/10 bg-white/70')}>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#5d685f]">Friday 14 Nov</p>
              <p className={cn('mt-1 text-xs font-bold', dark ? 'text-white' : 'text-[#17211b]')}>Court 01 / 7v7</p>
            </div>
            <span className="font-display text-2xl font-bold">7 PM</span>
          </div>
          <MiniSlotChart dark={dark} active={7} />
        </div>
      </div>
    </Shell>
  );
}

function Pop({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className="relative overflow-hidden bg-[var(--demo-primary)] px-4 pb-6 pt-4 text-[var(--demo-primary-foreground)]">
        <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/15 blur-2xl" aria-hidden />
        <MiniHeader dark />
        <p className="relative mt-7 text-[8px] font-black uppercase tracking-[0.2em] opacity-60">Friday / 14 November</p>
        <p className="relative mt-1 font-display text-4xl font-black leading-none tracking-[-0.06em]">14</p>
        <p className="relative text-[9px] font-semibold opacity-60">Basketball / Indoor court</p>
      </div>
      <div className={cn('rounded-t-[2rem] px-4 py-4', dark ? 'bg-[#0f1613]' : 'bg-[#fbf8f1]')}>
        <div className="flex gap-1.5">
          {['17:00', '18:00', '19:00', '20:00'].map((time, index) => (
            <span key={time} className={cn('flex-1 rounded-full border py-2 text-center text-[8px] font-bold', index === 2 ? 'border-[var(--demo-primary)] bg-[var(--demo-primary)] text-[var(--demo-primary-foreground)]' : dark ? 'border-white/10 text-white/60' : 'border-[#ded7c9] text-[#5d685f]')}>
              {time}
            </span>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-[#f3b55f]/40 bg-[#f3b55f]/15 p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[8px] font-bold text-[#7a5a1e]">COURT 01 / 5V5</p>
              <p className={cn('mt-1 text-xs font-bold', dark ? 'text-white' : 'text-[#17211b]')}>Basketball</p>
            </div>
            <p className="text-lg font-black text-[#7a5a1e]">{formatInr(800)}</p>
          </div>
          <MiniSlotChart dark={dark} active={4} />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className={cn('text-[8px] font-bold', dark ? 'text-white/60' : 'text-[#5d685f]')}>1 hour / peak</span>
          <span className="rounded-full bg-[var(--demo-primary)] px-3 py-2 text-[8px] font-bold text-[var(--demo-primary-foreground)]">Book this slot</span>
        </div>
        <div className={cn('mt-3 rounded-xl border p-2.5', dark ? 'border-white/10 bg-white/[0.04]' : 'border-[#ded7c9] bg-white/70')}>
          <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#5d685f]">Indoor courts</p>
          <div className="mt-1 grid grid-cols-2 gap-1 text-[7px] font-semibold text-[#5d685f]">
            <span>3 courts</span>
            <span>Free parking</span>
            <span>Changing rooms</span>
            <span>Drinking water</span>
          </div>
        </div>
        <div className={cn('mt-auto flex items-center justify-between border-t pt-2 text-[7px] font-semibold', dark ? 'border-white/10 text-white/45' : 'border-[#ded7c9] text-[#5d685f]')}>
          <span>Basketball / Badminton</span>
          <span>Open until 10 pm</span>
        </div>
      </div>
    </Shell>
  );
}

function Minimal({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className={cn('flex min-h-full flex-col px-5 pb-6 pt-5', dark ? 'bg-[#0f1613]' : 'bg-[#fbf8f1]')}>
        <MiniHeader dark={dark} />
        <div className="mt-12 border-y border-current/10 py-5">
          <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-[#5d685f]">Indoor court / Bengaluru</p>
          <p className={cn('mt-3 font-display text-3xl font-medium leading-[0.95] tracking-[-0.04em]', dark ? 'text-white' : 'text-[#17211b]')}>
            A quiet place
            <br />
            to play well.
          </p>
        </div>
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between border-b border-current/10 pb-2">
            <span className="text-[9px] text-[#5d685f]">Badminton</span>
            <span className={cn('text-[9px] font-bold', dark ? 'text-white' : 'text-[#17211b]')}>Court 01</span>
          </div>
          <div className="flex items-center justify-between border-b border-current/10 pb-2">
            <span className="text-[9px] text-[#5d685f]">Friday 14 Nov</span>
            <span className={cn('text-[9px] font-bold', dark ? 'text-white' : 'text-[#17211b]')}>7:00 PM</span>
          </div>
          <div className="flex items-center justify-between border-b border-current/10 pb-2">
            <span className="text-[9px] text-[#5d685f]">60 minutes</span>
            <span className={cn('text-[9px] font-bold', dark ? 'text-white' : 'text-[#17211b]')}>{formatInr(800)}</span>
          </div>
        </div>
        <div className={cn('mt-4 rounded-lg border p-2.5', dark ? 'border-white/10 bg-white/[0.03]' : 'border-[#ded7c9] bg-white/60')}>
          <div className="flex items-center justify-between">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#5d685f]">Day shape</p>
            <span className="rounded-full border border-current/10 px-2 py-0.5 text-[7px] font-bold text-[#1e5b43]">7 open</span>
          </div>
          <MiniSlotChart dark={dark} active={5} />
        </div>
        <button type="button" tabIndex={-1} className="mt-5 flex h-9 w-full items-center justify-center rounded-md bg-[var(--demo-primary)] text-[9px] font-bold text-[var(--demo-primary-foreground)]">
          Reserve this slot
        </button>
        <div className={cn('mt-auto flex items-center justify-between border-t pt-2 text-[7px] font-semibold', dark ? 'border-white/10 text-white/45' : 'border-[#ded7c9] text-[#5d685f]')}>
          <span>Floodlights / Parking / 2 courts</span>
          <span>Free cancellation</span>
        </div>
      </div>
    </Shell>
  );
}

function Classic({ dark, palette }: { dark: boolean; palette: SitePalette }) {
  return (
    <Shell dark={dark} palette={palette}>
      <div className={cn('flex min-h-full flex-col px-4 pb-5 pt-4', dark ? 'bg-[#121b16]' : 'bg-[#f4eddd]')}>
        <MiniHeader dark={dark} />
        <div className="mt-8 border-b border-[#7a3e2f]/20 pb-4">
          <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-[var(--demo-primary)]">Est. 2026 / Chennai</p>
          <p className={cn('mt-2 font-serif text-3xl leading-none', dark ? 'text-white' : 'text-[#17211b]')}>
            The Cricket
            <br />
            <span className="italic text-[var(--demo-primary)]">Ground.</span>
          </p>
        </div>
        <div className="mt-4 overflow-hidden rounded-lg border border-[#7a3e2f]/20">
          <div className="grid grid-cols-3 bg-[#7a3e2f]/10 px-3 py-2 text-[7px] font-black uppercase tracking-wider text-[var(--demo-primary)]">
            <span>Court</span>
            <span>Time</span>
            <span className="text-right">Rate</span>
          </div>
          {[
            ['Box 01', '6 PM', 1200],
            ['Box 02', '7 PM', 1400],
            ['Box 03', '8 PM', 1400],
          ].map(([court, time, price], index) => (
            <div key={String(court)} className={cn('grid grid-cols-3 border-t border-[#7a3e2f]/10 px-3 py-2 text-[8px]', index === 1 ? 'bg-[#7a3e2f]/10' : '', dark ? 'text-white/70' : 'text-[#5d685f]')}>
              <span className="font-bold">{court}</span>
              <span>{time}</span>
              <span className="text-right font-bold">{formatInr(Number(price))}</span>
            </div>
          ))}
        </div>
        <div className={cn('mt-3 rounded-lg border p-2.5', dark ? 'border-white/10 bg-white/[0.03]' : 'border-[#7a3e2f]/15 bg-white/50')}>
          <div className="flex items-center justify-between">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#7a3e2f]">Scoreboard</p>
            <p className="text-[8px] font-bold text-[#7a3e2f]">3 boxes open</p>
          </div>
          <MiniSlotChart dark={dark} active={8} />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className={cn('text-[8px] font-bold', dark ? 'text-white/60' : 'text-[#5d685f]')}>Friday / 14 Nov</span>
          <span className="rounded-full bg-[var(--demo-primary)] px-3 py-2 text-[8px] font-bold text-[var(--demo-primary-foreground)]">Book a slot</span>
        </div>
        <div className={cn('mt-3 rounded-lg border p-2.5', dark ? 'border-white/10 bg-white/[0.03]' : 'border-[#7a3e2f]/15 bg-white/50')}>
          <div className="flex items-center justify-between">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#7a3e2f]">Club note</p>
            <span className="text-[7px] font-semibold text-[#7a3e2f]">3 boxes open</span>
          </div>
        </div>
        <div className={cn('mt-auto flex items-center justify-between border-t pt-2 text-[7px] font-semibold', dark ? 'border-white/10 text-white/45' : 'border-[#7a3e2f]/15 text-[#5d685f]')}>
          <span>Box cricket / 3 boxes</span>
          <span>Free parking</span>
        </div>
      </div>
    </Shell>
  );
}

function FloatingNotes() {
  return (
    <div className="phone-floaters" aria-hidden>
      <div className="phone-floater phone-floater-one">
        <CheckCircle2 className="size-3.5 text-[#c9f16c]" />
        <span>
          Slot held <strong>09:42</strong>
        </span>
      </div>
      <div className="phone-floater phone-floater-two">
        <IndianRupee className="size-3.5 text-[#c9f16c]" />
        <span>
          UPI <strong>{formatInr(300)}</strong> received
        </span>
      </div>
      <div className="phone-floater phone-floater-three">
        <CalendarCheck2 className="size-3.5 text-[#c9f16c]" />
        <span>
          New booking <strong>Court 2</strong>
        </span>
      </div>
    </div>
  );
}

export function TemplateDemo({ labels }: { labels?: Partial<DemoLabels> }) {
  const copy = { ...DEFAULT_LABELS, ...labels };
  const [selected, setSelected] = React.useState(0);
  const [dark, setDark] = React.useState(true);
  const [paletteId, setPaletteId] = React.useState<(typeof SITE_PALETTE_IDS)[number]>('floodlight');
  const [playing, setPlaying] = React.useState(true);
  const [hovered, setHovered] = React.useState(false);
  const [focusWithin, setFocusWithin] = React.useState(false);
  const [tilt, setTilt] = React.useState({ x: 0, y: 0 });
  const [inView, setInView] = React.useState(true);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const active = TEMPLATE_SHOWCASE[selected];

  React.useEffect(() => {
    const element = stageRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '180px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const palette = SITE_PALETTES[paletteId];

  React.useEffect(() => {
    if (!playing || reduceMotion || hovered || focusWithin || !inView) return;
    const timer = window.setTimeout(() => {
      const next = (selected + 1) % TEMPLATE_SHOWCASE.length;
      setSelected(next);
      setDark(TEMPLATE_SHOWCASE[next].defaultDark);
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [focusWithin, hovered, playing, reduceMotion, selected, inView]);

  const preview =
    active.id === 'stadium' ? (
      <Stadium dark={dark} palette={palette} />
    ) : active.id === 'fresh' ? (
      <Fresh dark={dark} palette={palette} />
    ) : active.id === 'type' ? (
      <BigType dark={dark} palette={palette} />
    ) : active.id === 'pop' ? (
      <Pop dark={dark} palette={palette} />
    ) : active.id === 'minimal' ? (
      <Minimal dark={dark} palette={palette} />
    ) : (
      <Classic dark={dark} palette={palette} />
    );

  const moveTilt = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 5, y: px * 5 });
  };

  return (
    <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.04] p-3 shadow-2xl backdrop-blur-md sm:p-4">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-1 pb-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f16c]">
            <span className="phone-live-dot" aria-hidden /> {copy.demo}
          </p>
          <p className="mt-1 truncate text-[10px] text-white/45">
            {active.name} / {active.sports[0]}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-1 text-[9px] font-bold text-white/60">{copy.sample}</span>
          <IconButton
            label={playing ? copy.pause : copy.play}
            variant="ghost"
            size="icon-sm"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => setPlaying((value) => !value)}
          >
            {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
          </IconButton>
          <IconButton
            label={dark ? copy.light : copy.dark}
            variant="ghost"
            size="icon-sm"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => setDark((value) => !value)}
          >
            {dark ? <Sun className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
          </IconButton>
        </div>
      </div>

      <div
        ref={stageRef}
        className="relative mt-3"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setTilt({ x: 0, y: 0 });
        }}
        onFocus={() => setFocusWithin(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false);
        }}
        onPointerMove={moveTilt}
        onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      >
        <div
          key={`${active.id}-${dark}-${paletteId}`}
          className="phone-swap"
          style={{ '--tilt-x': `${tilt.x}deg`, '--tilt-y': `${tilt.y}deg` } as React.CSSProperties}
        >
          {preview}
        </div>
        <FloatingNotes />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/40">{copy.palette}</span>
          <div className="flex flex-wrap gap-1" role="group" aria-label={copy.palette}>
            {SITE_PALETTE_IDS.map((id) => {
              const option = SITE_PALETTES[id];
              const swatch = dark ? option.dark : option.light;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={paletteId === id}
                  aria-label={`${copy.palette}: ${option.name}`}
                  title={option.name}
                  onClick={() => setPaletteId(id)}
                  className={cn(
                    'grid size-11 place-items-center rounded-lg border transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f16c]',
                    paletteId === id ? 'border-[#c9f16c] bg-white/10' : 'border-white/10 hover:bg-white/[0.06]'
                  )}
                >
                  <span className="size-4 rounded-full border border-black/10" style={{ background: swatch.accent }} aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-[9px] font-semibold text-white/35">{active.sports.join(' / ')}</p>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3" role="group" aria-label={copy.template}>
        {TEMPLATE_SHOWCASE.map((template, index) => (
          <button
            key={template.id}
            type="button"
            aria-pressed={selected === index}
            onClick={() => {
              setSelected(index);
              setDark(template.defaultDark);
            }}
            className={cn(
              'min-h-11 rounded-lg border px-2 py-1 text-left text-[10px] font-bold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f16c]',
              selected === index
                ? 'border-[#c9f16c]/50 bg-[#c9f16c]/10 text-[#c9f16c]'
                : 'border-white/10 text-white/60 hover:border-white/20 hover:text-white/80'
            )}
          >
            {template.name}
          </button>
        ))}
      </div>

      <p className="mt-3 text-[9px] leading-4 text-white/35">{copy.illustrative}</p>
    </div>
  );
}
