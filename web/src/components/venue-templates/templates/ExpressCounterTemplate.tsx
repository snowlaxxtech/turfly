'use client';

import * as React from 'react';
import { Moon, ShieldCheck, Sun, Sunset, Zap } from 'lucide-react';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, useVenueBooking } from '@/lib/venue-templates/hooks';
import {
  buildTemplateAutoAbout,
  VenueOptionalSections,
  VenueSubdomainFooter,
  VenueSubdomainHeader,
  type VenueTemplateData,
} from '../shared/TemplateChrome';

/** 8. Express Counter - Zero marketing scroll, native mobile booking app sheet UI with 7-day carousel + period pills + 2-col fast tap grid. */
export function ExpressCounterTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['express-counter'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const activePrice = booking.selectedSlot?.priceRupees ?? data.startingPriceRupees;

  return (
    <div
      style={
        {
          '--venue-accent': accent,
          backgroundColor: archetype.bg,
          color: archetype.text,
          fontFamily: archetype.bodyFont,
        } as React.CSSProperties
      }
      className="min-h-screen pb-24"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} compact />

      <section id="slots" className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-white p-4" style={{ borderColor: archetype.border }}>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold sm:text-xl" style={{ fontFamily: archetype.headingFont }}>
                {data.name}
              </h1>
              {data.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <ShieldCheck className="size-3" aria-hidden /> Verified Venue
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[#64748B]">
              {[data.locality, data.city].filter(Boolean).join(', ')} •{' '}
              {data.sports.slice(0, 2).map((s) => sportName(s)).join(', ')}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold tabular-nums" style={{ color: accent }}>
            <Zap className="size-3.5" aria-hidden /> ₹{data.startingPriceRupees}/hr
          </span>
        </div>

        {data.bookingSlot ? (
          <div className="rounded-2xl border bg-white p-4 sm:p-5" style={{ borderColor: archetype.border }}>
            {data.bookingSlot}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {booking.dates.map((d) => {
                const active = booking.selectedDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => booking.setSelectedDate(d.iso)}
                    className="flex min-w-[68px] shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-center"
                    style={{
                      borderColor: active ? accent : archetype.border,
                      backgroundColor: active ? accent : '#FFFFFF',
                      color: active ? accentFg : archetype.text,
                    }}
                  >
                    <span className="text-[10px] font-bold uppercase">{d.dayShort}</span>
                    <span className="text-base font-bold tabular-nums">{d.dayNum}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All hours', icon: Zap },
                { id: 'morning', label: 'Morning', icon: Sun },
                { id: 'afternoon', label: 'Afternoon', icon: Sunset },
                { id: 'night', label: 'Floodlight Night', icon: Moon },
              ].map((pill) => {
                const active = booking.periodFilter === pill.id;
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => booking.setPeriodFilter(pill.id as typeof booking.periodFilter)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
                    style={{
                      borderColor: active ? accent : archetype.border,
                      backgroundColor: active ? accent : '#FFFFFF',
                      color: active ? accentFg : '#475569',
                    }}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {booking.courtSlots.map((slot) => {
                const selected = booking.selectedSlot?.slotId === slot.slotId;
                const disabled = slot.status !== 'available';
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    disabled={disabled}
                    onClick={() => booking.setSelectedSlotId(slot.slotId)}
                    className="flex min-h-14 items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-all disabled:opacity-40"
                    style={{
                      borderColor: selected ? accent : archetype.border,
                      backgroundColor: selected ? accent : '#FFFFFF',
                      color: selected ? accentFg : archetype.text,
                    }}
                  >
                    <div>
                      <p className="text-xs font-bold tabular-nums">{formatShortTime(slot.startTime)}</p>
                      <p className="text-[10px] opacity-75">{slot.courtName}</p>
                    </div>
                    <span className="text-sm font-bold tabular-nums">
                      {disabled ? slot.status : `₹${slot.priceRupees}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5">
          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={activePrice}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
            compact
          />
        </div>

        <p className="mt-4 text-xs leading-5 text-[#64748B]">{buildTemplateAutoAbout(data)}</p>
      </section>

      {!data.bookingSlot ? (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3 backdrop-blur-md"
          style={{ borderColor: archetype.border, paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[#64748B]">
                {booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : 'Pick a slot above'}
              </p>
              <p className="text-base font-bold tabular-nums">
                ₹{activePrice} <span className="text-xs font-normal text-[#64748B]">• ₹{Math.ceil(activePrice / 10)}/head</span>
              </p>
            </div>
            <a
              href="#slots"
              className="inline-flex min-h-11 items-center justify-center rounded-xl px-6 text-xs font-bold"
              style={{ backgroundColor: accent, color: accentFg }}
            >
              Hold &amp; pay UPI
            </a>
          </div>
        </div>
      ) : null}

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
