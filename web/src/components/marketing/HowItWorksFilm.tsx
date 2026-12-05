'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronRight,
  Globe2,
  LayoutTemplate,
  MapPin,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatInr } from '@/lib/site-config';

type SceneId = 'setup' | 'look' | 'live' | 'day';

const SCENES: {
  id: SceneId;
  number: string;
  title: string;
  short: string;
  body: string;
  render: () => React.ReactNode;
}[] = [
  {
    id: 'setup',
    number: '01',
    title: 'Tell us about your turf',
    short: 'Your turf',
    body: 'Phone, name, area, courts and prices. The setup saves as you go, so you can finish on the ground or later from the counter.',
    render: () => <SetupScene />,
  },
  {
    id: 'look',
    number: '02',
    title: 'Pick a look that feels like your ground',
    short: 'Pick a look',
    body: 'Choose a template, palette and type direction. The real site updates live, with the same prices, courts and photos you entered.',
    render: () => <LookScene />,
  },
  {
    id: 'live',
    number: '03',
    title: 'Share one link everywhere',
    short: 'Share link',
    body: 'Put the booking page in Google, Instagram and WhatsApp. Players see live slots, not a phone number and a guess.',
    render: () => <LiveScene />,
  },
  {
    id: 'day',
    number: '04',
    title: 'Run the day from your pocket',
    short: 'Run the day',
    body: 'Bookings, balances, walk-ins and collections land in one calm console. Close the day before you leave the ground.',
    render: () => <DayScene />,
  },
];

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

function SetupScene() {
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[1.15fr_0.85fr]">
      <div className="film-panel flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="film-live-pill">Step 1 of 5</span>
          <span className="text-[9px] font-semibold text-white/35">About 6 minutes</span>
        </div>
        <div className="film-field">
          <span>Turf name</span>
          <strong>Green Lane Arena</strong>
        </div>
        <div className="film-field">
          <span>Area</span>
          <strong>Indiranagar, Bengaluru</strong>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="film-field">
            <span>Courts</span>
            <strong>2</strong>
          </div>
          <div className="film-field">
            <span>Sports</span>
            <strong>Football, Cricket</strong>
          </div>
        </div>
        <div className="film-field">
          <span>Starting price</span>
          <strong>{formatInr(1200)} / hour</strong>
        </div>
        <div className="mt-auto flex items-center justify-between rounded-lg bg-[#c9f16c] px-3 py-2 text-[10px] font-extrabold text-[#10210e]">
          Continue
          <ArrowRight className="size-3.5" aria-hidden />
        </div>
      </div>
      <div className="film-panel relative flex flex-col justify-between overflow-hidden">
        <div className="pitch-pattern absolute inset-0 opacity-30" aria-hidden />
        <div className="relative">
          <span className="film-live-pill">Map pin</span>
          <p className="mt-2 text-xs font-bold text-white">Indiranagar</p>
          <p className="text-[9px] text-white/45">12.97 N, 77.64 E</p>
        </div>
        <div className="film-pin relative mx-auto grid size-16 place-items-center rounded-full border border-[#c9f16c]/40 bg-[#c9f16c]/10 text-[#c9f16c]">
          <MapPin className="size-6" aria-hidden />
        </div>
        <div className="relative rounded-lg bg-black/25 p-2 text-[9px] leading-4 text-white/55">
          Photo upload: two courts, floodlights, parking
        </div>
      </div>
    </div>
  );
}

function LookScene() {
  const templates = [
    { name: 'Stadium Night', note: 'Floodlit football' },
    { name: 'Fresh Pitch', note: 'Neighbourhood turf' },
    { name: 'Court Pop', note: 'Indoor courts' },
  ];
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[0.9fr_1.1fr]">
      <div className="film-panel space-y-1.5">
        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/35">Choose a direction</p>
        {templates.map((template, index) => (
          <div
            key={template.name}
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg border px-2 py-2 text-[10px]',
              index === 0 ? 'border-[#c9f16c]/40 bg-[#c9f16c]/10 text-[#d9ff9a]' : 'border-white/10 bg-black/10 text-white/55'
            )}
          >
            <span>
              <span className="block font-bold">{template.name}</span>
              <span className="block text-[8px] opacity-60">{template.note}</span>
            </span>
            {index === 0 ? <Check className="size-3.5" aria-hidden /> : <ChevronRight className="size-3.5 opacity-40" aria-hidden />}
          </div>
        ))}
        <div className="mt-auto flex items-center gap-1.5 pt-2">
          {['#c9f16c', '#1e5b43', '#b45309', '#2563eb', '#7a3e2f'].map((color, index) => (
            <span
              key={color}
              className={cn('size-5 rounded-full border', index === 0 ? 'border-white' : 'border-white/20')}
              style={{ background: color }}
              aria-hidden
            />
          ))}
        </div>
      </div>
      <div className="film-panel">
        <div className="overflow-hidden rounded-xl bg-[#07140e]">
          <div className="relative overflow-hidden px-3 pb-4 pt-3">
            <div className="pitch-pattern absolute inset-0 opacity-30" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className="font-display text-xs font-bold text-white">BookTurfly</span>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[7px] font-bold text-white/60">Book now</span>
            </div>
            <p className="relative mt-5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#c9f16c]">Floodlit football</p>
            <p className="relative mt-1 font-display text-2xl font-bold leading-none text-white">Own the night.</p>
            <div className="relative mt-2 flex gap-1">
              <span className="film-live-pill">Open now</span>
              <span className="rounded-full border border-white/15 px-2 py-1 text-[8px] font-bold text-white/60">From {formatInr(1200)}</span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1 border-t border-white/10 p-2">
            {['6 PM', '7 PM', '8 PM', '9 PM'].map((time, index) => (
              <span
                key={time}
                className={cn(
                  'rounded-md border py-1.5 text-center text-[8px] font-bold',
                  index === 1 ? 'border-[#c9f16c] bg-[#c9f16c] text-[#10210e]' : 'border-white/10 text-white/55'
                )}
              >
                {time}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[9px] text-white/40">
          <Sparkles className="size-3 text-[#c9f16c]" aria-hidden /> Palette, type and radius change together.
        </p>
      </div>
    </div>
  );
}

function LiveScene() {
  const cells = Array.from({ length: 49 }, (_, index) => index % 4 === 1 || index % 9 === 3);
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[1.1fr_0.9fr]">
      <div className="film-panel flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="film-live-pill">Live</span>
          <span className="text-[9px] font-semibold text-white/35">Approved and public</span>
        </div>
        <p className="mt-1 break-all font-mono text-xs font-bold text-white">greenlane.bookturfly.in</p>
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#c9f16c] px-2.5 py-1.5 text-[9px] font-extrabold text-[#10210e]">
            <Share2 className="size-3" aria-hidden /> Copy link
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-[9px] font-bold text-white/65">
            WhatsApp
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-[9px] font-bold text-white/65">
            Instagram
          </span>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-1.5 text-[9px]">
          {[
            ['Google profile', Check],
            ['Instagram bio', Check],
            ['WhatsApp greeting', Check],
            ['Poster QR', Check],
          ].map(([label, Icon]) => (
            <span key={String(label)} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/15 px-2 py-1.5 text-white/60">
              <Icon className="size-3 text-[#c9f16c]" aria-hidden /> {String(label)}
            </span>
          ))}
        </div>
      </div>
      <div className="film-panel flex flex-col items-center justify-center gap-2">
        <div className="film-qr" aria-hidden>
          {cells.map((off, index) => (
            <span key={index} className={off ? 'is-off' : undefined} />
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-[9px] font-semibold text-white/45">
          <QrCode className="size-3" aria-hidden /> Scan to open the live site
        </p>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/15 px-2 py-1.5 text-[8px] text-white/45">
          <Globe2 className="size-3 text-[#c9f16c]" aria-hidden /> Indexed when the content bar is met
        </div>
      </div>
    </div>
  );
}

function DayScene() {
  const bars = [42, 58, 36, 72, 64, 88, 76, 52, 92, 60, 70, 44, 80, 56];
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[1.1fr_0.9fr]">
      <div className="film-panel">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold text-white">Today</p>
          <span className="film-live-pill">Live</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[
            [formatInr(18400), 'Collected'],
            ['12', 'Bookings'],
            ['4', 'Open slots'],
          ].map(([value, label]) => (
            <div key={label} className="rounded-lg border border-white/10 bg-black/15 p-2">
              <p className="font-display text-sm font-bold text-white">{value}</p>
              <p className="mt-0.5 text-[7px] font-bold uppercase tracking-[0.1em] text-white/35">{label}</p>
            </div>
          ))}
        </div>
        <div className="film-chart mt-3" aria-hidden>
          {bars.map((height, index) => (
            <span
              key={index}
              className={cn('film-chart-bar', index === 8 && 'is-hot')}
              style={{ height: `${height}%`, animationDelay: `${index * 45}ms` }}
            />
          ))}
        </div>
        <div className="mt-2 space-y-1">
          {[
            ['7:00 PM', 'Court 2', 'Rahul + 9', 'Paid'],
            ['8:00 PM', 'Court 1', 'Walk-in', 'Cash'],
          ].map(([time, court, who, state], index) => (
            <div key={time} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/10 px-2 py-1.5 text-[9px]">
              <span className="font-mono text-white/45">{time}</span>
              <span className="min-w-0 flex-1 truncate font-semibold text-white/75">
                {court} / {who}
              </span>
              <span className={cn('rounded-full px-1.5 py-0.5 text-[7px] font-bold', index === 0 ? 'bg-[#c9f16c]/15 text-[#d9ff9a]' : 'bg-white/10 text-white/60')}>
                {state}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="film-panel flex flex-col gap-2">
        <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white/35">
          <CalendarCheck2 className="size-3 text-[#c9f16c]" aria-hidden /> Next up
        </p>
        <div className="rounded-xl bg-[#c9f16c] p-3 text-[#10210e]">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.12em]">7:00 PM / Court 2</p>
          <p className="mt-1 font-display text-lg font-bold leading-none">Rahul + 9</p>
          <p className="mt-1 text-[9px] font-semibold opacity-70">Paid online {formatInr(1200)}</p>
        </div>
        <div className="space-y-1 text-[9px]">
          {[
            ['8:00 PM', 'Walk-in', 'Collect cash'],
            ['9:00 PM', 'Aisha + 5', 'Balance due'],
          ].map(([time, who, state]) => (
            <div key={time} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 px-2 py-1.5">
              <span className="font-mono text-white/45">{time}</span>
              <span className="flex-1 truncate text-white/70">{who}</span>
              <span className="text-white/40">{state}</span>
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-2 rounded-lg border border-white/10 bg-black/15 p-2 text-[9px] text-white/45">
          <Wallet className="size-3 text-[#c9f16c]" aria-hidden /> UPI, cash and balance in one closing
        </div>
      </div>
    </div>
  );
}

export function HowItWorksFilm() {
  const [active, setActive] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [inView, setInView] = React.useState(false);
  const shellRef = React.useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const scene = SCENES[active];

  React.useEffect(() => {
    const element = shellRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '120px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!playing || reduceMotion || !inView) return;
    const timer = window.setTimeout(() => {
      setActive((value) => (value + 1) % SCENES.length);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [active, playing, reduceMotion, inView]);

  return (
    <div ref={shellRef} className="film-shell">
      <div className="film-frame">
        <div className="film-topbar">
          <span className="film-dot film-dot-red" aria-hidden />
          <span className="film-dot film-dot-amber" aria-hidden />
          <span className="film-dot film-dot-green" aria-hidden />
          <span className="ml-2 flex items-center gap-1.5 text-[9px] font-bold text-white/45">
            <Store className="size-3 text-[#c9f16c]" aria-hidden /> turfly studio
          </span>
          <span className="ml-auto film-live-pill">
            <span className="phone-live-dot" aria-hidden /> Live demo
          </span>
        </div>

        <div className="grid gap-4 p-3 sm:p-4 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
          <div className="min-w-0">
            <div className="film-canvas">
              <div key={scene.id} className="film-scene">
                {scene.render()}
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="film-progress-track flex-1">
                <span key={`${scene.id}-${inView}`} className={cn('film-progress-bar', !playing && 'is-paused')} />
              </div>
              <button
                type="button"
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? 'Pause the walkthrough' : 'Play the walkthrough'}
                className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 text-white/60 transition-colors hover:bg-white/5 hover:text-white"
              >
                {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActive(0);
                  setPlaying(true);
                }}
                aria-label="Replay from the first step"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 text-white/60 transition-colors hover:bg-white/5 hover:text-white"
              >
                <RotateCcw className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>

          <div className="min-w-0 px-1 pb-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#c9f16c]">A 30 second walkthrough</p>
            <h3 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-3xl">
              {scene.title}
            </h3>
            <p className="mt-2 max-w-md text-xs leading-6 text-white/55 sm:text-sm">{scene.body}</p>
            <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-1" role="group" aria-label="Walkthrough steps">
              {SCENES.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={index === active}
                  onClick={() => {
                    setActive(index);
                    setPlaying(false);
                  }}
                  className={cn(
                    'flex min-h-11 items-center gap-2 rounded-lg border px-2.5 text-left text-[11px] font-bold transition-colors',
                    index === active
                      ? 'border-[#c9f16c]/40 bg-[#c9f16c]/10 text-[#d9ff9a]'
                      : 'border-white/10 text-white/50 hover:bg-white/5 hover:text-white/75'
                  )}
                >
                  <span className={cn('font-mono text-[9px]', index === active ? 'text-[#c9f16c]' : 'text-white/30')}>{item.number}</span>
                  <span className="min-w-0 whitespace-normal leading-4">{item.short}</span>
                  {index === active ? <span className="ml-auto size-1.5 rounded-full bg-[#c9f16c]" aria-hidden /> : null}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#c9f16c] px-3.5 text-xs font-extrabold text-[#10210e] transition-transform hover:-translate-y-0.5"
              >
                Get started <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              <Link
                href="/for-owners"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/15 px-3.5 text-xs font-bold text-white/70 transition-colors hover:bg-white/5 hover:text-white"
              >
                <LayoutTemplate className="size-3.5" aria-hidden /> See the owner page
              </Link>
            </div>
          </div>
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        Step {active + 1} of {SCENES.length}: {scene.title}
      </p>
    </div>
  );
}
