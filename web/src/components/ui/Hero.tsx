'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarCheck2, ChevronDown, MapPin, Search, ShieldCheck, Timer, Trophy } from 'lucide-react';
import { SPORTS } from '@/lib/domain';
import { cn } from '@/lib/utils';

export type HeroInventory = {
  venues: number;
  cities: number;
  live: boolean;
};

type SlotState = 'open' | 'held' | 'booked';

type Slot = {
  start: string;
  end: string;
  price: string;
  state: SlotState;
};

const SLOTS: Slot[] = [
  { start: '18:00', end: '19:00', price: '900', state: 'open' },
  { start: '18:30', end: '19:30', price: '900', state: 'held' },
  { start: '19:00', end: '20:00', price: '1,100', state: 'open' },
  { start: '19:30', end: '20:30', price: '1,100', state: 'open' },
  { start: '20:00', end: '21:00', price: '1,100', state: 'booked' },
  { start: '20:30', end: '21:30', price: '900', state: 'open' },
];

const DEFAULT_SLOT = 2;

const CITIES = ['Chennai', 'Bengaluru', 'Hyderabad'];

function sportLabel(name: string) {
  return name.replace('Football (5-a-side)', 'Football 5v5').replace('Football (7-a-side)', 'Football 7v7');
}

export function Hero({ inventory }: { inventory?: HeroInventory }) {
  const live = Boolean(inventory?.live);
  const venueLabel = inventory
    ? inventory.venues >= 48
      ? '48+ approved venues'
      : `${inventory.venues} approved ${inventory.venues === 1 ? 'venue' : 'venues'}`
    : null;
  const cityLabel = inventory && inventory.cities > 0
    ? `${inventory.cities} ${inventory.cities === 1 ? 'city' : 'cities'}`
    : null;

  return (
    <section className="relative overflow-hidden border-b border-border bg-background">
      <div className="container-wide relative grid gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-20">
        <div className="min-w-0 max-w-2xl">
          <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            <span className="relative flex size-2" aria-hidden>
              {live ? (
                <span className="absolute inline-flex size-full rounded-full bg-primary/50 motion-safe:animate-ping" />
              ) : null}
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            {live && venueLabel ? (
              <span>
                {venueLabel}
                {cityLabel ? ` / ${cityLabel}` : ''}
              </span>
            ) : (
              <span>Marketplace preview</span>
            )}
          </p>

          <h1 className="mt-5 text-[clamp(2.8rem,7vw,5.5rem)] font-semibold leading-[0.92] tracking-[-0.055em] text-foreground">
            Book the ground.
            <span className="mt-1 block font-serif font-normal italic text-primary">Keep your night.</span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
            Find an open slot, see the real price and hold it while the squad gets ready.
            No calls, no screenshots and no double bookings.
          </p>

          <SearchForm />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="eyebrow text-muted-foreground">City filters</span>
            {CITIES.map((city) => (
              <Link
                key={city}
                href={`/explore?city=${encodeURIComponent(city)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
              >
                {city}
              </Link>
            ))}
            <Link
              href="/cities"
              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-primary/25 bg-primary/[0.06] px-3 text-xs font-semibold text-primary transition-colors hover:border-primary/50"
            >
              All cities <ArrowRight className="size-3" aria-hidden />
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden />
              No double bookings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Timer className="size-3.5 text-primary" aria-hidden />
              10 minute holds
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarCheck2 className="size-3.5 text-primary" aria-hidden />
              Pay at the venue
            </span>
          </div>
        </div>

        <MatchdayBoard />
      </div>
    </section>
  );
}

function SearchForm() {
  return (
    <form action="/explore" role="search" aria-label="Venue search" className="mt-7 max-w-2xl">
      <div className="rounded-xl border border-border bg-card p-1.5 shadow-lift">
        <div className="grid sm:grid-cols-[1.25fr_0.8fr_0.85fr_auto]">
          <label className="flex min-w-0 flex-col justify-center rounded-lg border-b border-border px-3 py-2 transition-colors focus-within:bg-secondary/70 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card sm:border-b-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Where
            </span>
            <span className="relative mt-1 flex items-center">
              <Search className="pointer-events-none absolute left-0 size-4 text-muted-foreground" aria-hidden />
              <input
                name="q"
                type="search"
                placeholder="Area, turf or PIN code"
                aria-label="Search turfs"
                autoComplete="off"
                enterKeyHint="search"
                className="h-11 w-full border-0 bg-transparent pl-6 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </span>
          </label>

          <div className="grid grid-cols-2 sm:contents">
            <label className="flex min-w-0 flex-col justify-center border-b border-border px-3 py-2 transition-colors focus-within:bg-secondary/70 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card sm:border-b-0 sm:border-l">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                City
              </span>
              <span className="relative mt-1 flex items-center">
                <MapPin className="pointer-events-none absolute left-0 size-4 text-muted-foreground" aria-hidden />
                <select
                  name="city"
                  aria-label="City"
                  defaultValue=""
                  className="h-11 w-full appearance-none border-0 bg-transparent pl-6 pr-5 text-sm font-medium text-foreground focus:outline-none"
                >
                  <option value="">All cities</option>
                  {['Chennai', 'Bengaluru', 'Hyderabad', 'Mumbai', 'Delhi-NCR'].map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 size-3.5 text-muted-foreground" aria-hidden />
              </span>
            </label>

            <label className="flex min-w-0 flex-col justify-center border-b border-l border-border px-3 py-2 transition-colors focus-within:bg-secondary/70 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card sm:border-b-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Sport
              </span>
              <span className="relative mt-1 flex items-center">
                <Trophy className="pointer-events-none absolute left-0 size-4 text-muted-foreground" aria-hidden />
                <select
                  name="sport"
                  aria-label="Sport"
                  defaultValue=""
                  className="h-11 w-full appearance-none border-0 bg-transparent pl-6 pr-5 text-sm font-medium text-foreground focus:outline-none"
                >
                  <option value="">Any sport</option>
                  {SPORTS.slice(0, 8).map((sport) => (
                    <option key={sport.slug} value={sport.slug}>{sportLabel(sport.name)}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 size-3.5 text-muted-foreground" aria-hidden />
              </span>
            </label>
          </div>

          <button
            type="submit"
            className="mt-1.5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:ml-1.5 sm:mt-0 sm:h-auto sm:min-h-[56px]"
          >
            Find slots <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </form>
  );
}

function MatchdayBoard() {
  const [selected, setSelected] = React.useState(DEFAULT_SLOT);
  const slot = SLOTS[selected];

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[460px] lg:mx-0">
      <div className="relative">
        <div aria-hidden className="absolute inset-x-5 -bottom-3 top-4 rounded-xl border border-border" />
        <div className="relative overflow-hidden rounded-xl bg-[#10160f] text-[#f5f3ec] shadow-lift">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent 0 71px, rgba(245,243,236,.55) 71px 72px)',
          }}
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/10" aria-hidden />

        <div className="relative p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d7f23a]">Matchday board</p>
              <p className="mt-2 text-sm font-semibold text-white">BookTurfly Testing Arena</p>
              <p className="mt-0.5 text-[11px] text-white/55">Indiranagar, Bengaluru</p>
            </div>
            <span className="rounded-full border border-white/25 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/70">
              Preview
            </span>
          </div>

          <div className="mt-6 flex items-baseline justify-between gap-4">
            <p className="font-serif text-2xl italic text-white">This evening</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Tap a time</p>
          </div>

          <div className="relative mt-3">
            <div
              role="group"
              aria-label="Sample evening slots"
              className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto overscroll-x-contain"
            >
            {SLOTS.map((entry, index) => {
              const isSelected = index === selected;
              const isOpen = entry.state === 'open';
              return (
                <button
                  key={entry.start}
                  type="button"
                  disabled={!isOpen}
                  onClick={() => setSelected(index)}
                  aria-pressed={isSelected}
                  aria-label={`${entry.start} to ${entry.end}, ${
                    isOpen ? `available, Rs ${entry.price}` : entry.state === 'held' ? 'on hold' : 'already booked'
                  }`}
                  className={cn(
                    'flex h-16 min-w-14 flex-1 snap-start flex-col items-center justify-center gap-1.5 rounded-md border text-[11px] font-semibold tabular-nums transition-colors',
                    isSelected
                      ? 'border-[#d7f23a] bg-[#d7f23a] text-[#10160f]'
                      : isOpen
                        ? 'cursor-pointer border-white/15 bg-white/[0.03] text-white/80 hover:border-[#d7f23a]/60 hover:text-white'
                        : 'cursor-not-allowed border-dashed border-white/10 text-white/40'
                  )}
                >
                  <span>{entry.start}</span>
                  <span
                    className={cn(
                      'size-1.5 rounded-full',
                      isSelected
                        ? 'bg-[#10160f]'
                        : isOpen
                          ? 'bg-[#d7f23a]'
                          : entry.state === 'held'
                            ? 'bg-white/40'
                            : 'bg-white/15'
                    )}
                    aria-hidden
                  />
                </button>
              );
              })}
            </div>
            <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#10160f] to-transparent sm:hidden" />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-white/50">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[#d7f23a]" aria-hidden /> Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-white/40" aria-hidden /> On hold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-white/15" aria-hidden /> Booked
            </span>
          </div>

          <div className="mt-5 border-t border-white/15 pt-5" aria-live="polite">
            <div key={slot.start} className="animate-fade-up">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">Selected slot</p>
                  <p className="mt-1 text-2xl font-semibold leading-none tabular-nums text-white">
                    {slot.start} <span className="text-white/40">to</span> {slot.end}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">Price</p>
                  <p className="mt-1 text-2xl font-semibold leading-none tabular-nums text-white">
                    Rs {slot.price}
                    <span className="ml-1 text-[10px] font-medium text-white/50">/ hour</span>
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/60">
                <span>Court 02</span>
                <span className="size-1 rounded-full bg-white/30" aria-hidden />
                <span>Football 5v5</span>
                <span className="size-1 rounded-full bg-white/30" aria-hidden />
                <span>Pay at the venue</span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-dashed border-white/20 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[14rem] text-[10px] leading-4 text-white/55">
              Sample times. Real slots come from the venue calendar.
            </p>
            <Link
              href="/demo/venue"
              className="inline-flex min-h-11 items-center gap-1.5 text-[11px] font-semibold text-[#d7f23a] underline-offset-4 hover:underline"
            >
              Open sample venue <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          Price and hold are checked on the server
        </span>
        <Link
          href="/how-it-works"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
        >
          How booking works
        </Link>
      </div>
    </div>
  );
}
