'use client';

import * as React from 'react';
import { Award, MapPin, ShieldCheck } from 'lucide-react';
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

/** 2. Pavilion Club - Editorial Heritage Serif with centered crest, 1px rules, 2-col About + Tabular Rate Card. */
export function PavilionClubTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['pavilion-club'];
  const accent = data.accentColor || archetype.defaultAccent;
  const gold = archetype.secondaryAccent || '#B45309';
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const aboutText = buildTemplateAutoAbout(data);
  const weekdayRate = data.startingPriceRupees;
  const weekendRate = data.weekendPriceRupees || Math.round(weekdayRate * 1.25);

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
      className="min-h-screen"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} />

      <section className="mx-auto max-w-5xl border-b px-4 py-10 text-center sm:px-6 sm:py-14" style={{ borderColor: archetype.border }}>
        <div className="mx-auto max-w-2xl border border-double px-5 py-8 sm:px-10 sm:py-10" style={{ borderColor: `${gold}55`, backgroundColor: '#FFFFFF' }}>
          <div className="mx-auto inline-flex items-center gap-2 border px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ borderColor: gold, color: gold }}>
            <Award className="size-3.5" aria-hidden />
            {data.sports.slice(0, 2).map((s) => sportName(s)).join(' & ')}
          </div>

          <h1
            className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl"
            style={{ fontFamily: archetype.headingFont }}
          >
            {data.name}
          </h1>

          <div className="mx-auto my-4 h-px w-20" style={{ backgroundColor: gold }} aria-hidden />

          <p className="flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm" style={{ color: archetype.muted }}>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" style={{ color: accent }} aria-hidden />
              {[data.locality, data.city].filter(Boolean).join(', ')}
            </span>
            {data.isVerified ? (
              <span className="inline-flex items-center gap-1 font-bold" style={{ color: accent }}>
                <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
              </span>
            ) : null}
          </p>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-5xl border-b px-4 py-10 sm:px-6" style={{ borderColor: archetype.border }}>
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: gold }}>
              About the grounds
            </p>
            <h2 className="mt-2 text-2xl font-semibold" style={{ fontFamily: archetype.headingFont }}>
              Club standards, direct court booking.
            </h2>
            <p className="mt-3 text-sm leading-7" style={{ color: archetype.muted }}>
              {aboutText}
            </p>
            {data.facilities.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {data.facilities.map((facility) => (
                  <span
                    key={facility}
                    className="border px-2.5 py-1 text-xs font-medium"
                    style={{ borderColor: archetype.border, backgroundColor: archetype.surface }}
                  >
                    {facility}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="border bg-white p-5 sm:p-6" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: archetype.border }}>
              <h3 className="text-base font-semibold" style={{ fontFamily: archetype.headingFont }}>
                Tabular Rate Card
              </h3>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: gold }}>
                0% fee
              </span>
            </div>
            <table className="mt-3 w-full text-left text-xs">
              <tbody className="divide-y" style={{ borderColor: archetype.border }}>
                <tr>
                  <td className="py-3 font-semibold">Weekday Standard (Mon - Fri)</td>
                  <td className="py-3 text-right font-bold tabular-nums" style={{ color: accent }}>
                    ₹{weekdayRate} / hr
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-semibold">Weekend &amp; Floodlight Peak</td>
                  <td className="py-3 text-right font-bold tabular-nums" style={{ color: accent }}>
                    ₹{weekendRate} / hr
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-semibold">Active Courts / Pitches</td>
                  <td className="py-3 text-right font-semibold tabular-nums">{data.courts.length || 1}</td>
                </tr>
              </tbody>
            </table>
            <a
              href="#slots"
              className="mt-5 flex min-h-11 w-full items-center justify-center text-xs font-bold"
              style={{ backgroundColor: accent, color: accentFg, borderRadius: '8px' }}
            >
              Reserve court slot
            </a>
          </div>
        </div>
      </section>

      <section id="slots" className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          <div className="border bg-white p-5 sm:p-6" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
            {data.bookingSlot ? (
              data.bookingSlot
            ) : (
              <div>
                <h2 className="text-xl font-semibold" style={{ fontFamily: archetype.headingFont }}>
                  Court tee-sheet
                </h2>
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {booking.courtSlots.map((slot) => {
                    const selected = booking.selectedSlot?.slotId === slot.slotId;
                    const disabled = slot.status !== 'available';
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        disabled={disabled}
                        onClick={() => booking.setSelectedSlotId(slot.slotId)}
                        className="flex min-h-14 flex-col justify-between border p-2.5 text-left transition-colors disabled:opacity-40"
                        style={{
                          borderRadius: '8px',
                          borderColor: selected ? accent : archetype.border,
                          backgroundColor: selected ? accent : archetype.bg,
                          color: selected ? accentFg : archetype.text,
                        }}
                      >
                        <span className="text-[11px] font-bold tabular-nums">{formatShortTime(slot.startTime)}</span>
                        <span className="text-xs font-semibold tabular-nums">
                          {disabled ? slot.status : `₹${slot.priceRupees}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={booking.selectedSlot?.priceRupees ?? weekdayRate}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
          />
        </div>
      </section>

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
