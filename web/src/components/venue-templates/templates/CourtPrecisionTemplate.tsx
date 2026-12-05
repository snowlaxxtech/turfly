'use client';

import * as React from 'react';
import { CalendarDays, MapPin, ShieldCheck } from 'lucide-react';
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

/** 4. Court Precision - Swiss Minimal Grid skipping hero imagery to place Multi-Court Time Matrix immediately above fold. */
export function CourtPrecisionTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['court-precision'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const courtsToShow = React.useMemo(
    () => (data.courts.length > 0 ? data.courts : [{ id: 'court-1', name: 'Court 1', sports: data.sports, durationMinutes: 60 }]),
    [data.courts, data.sports]
  );
  const uniqueTimes = React.useMemo(
    () => Array.from(new Set(booking.slots.map((s) => s.startTime))).slice(0, 8),
    [booking.slots]
  );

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
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} compact />

      <section className="mx-auto max-w-6xl border-b px-4 py-6 sm:px-6" style={{ borderColor: archetype.border }}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: archetype.muted }}>
              {data.isVerified ? (
                <span className="inline-flex items-center gap-1 font-bold" style={{ color: accent }}>
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
                </span>
              ) : null}
              <span>{data.sports.slice(0, 3).map((s) => sportName(s)).join(' / ')}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden /> {[data.locality, data.city].filter(Boolean).join(', ')}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-4xl" style={{ fontFamily: archetype.headingFont }}>
              {data.name}
            </h1>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="border px-3 py-2 font-bold tabular-nums" style={{ borderColor: archetype.border, fontFamily: archetype.monoFont }}>
              FROM ₹{data.startingPriceRupees}/HR
            </span>
          </div>
        </div>
      </section>

      <section id="slots" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
            <CalendarDays className="size-4" aria-hidden /> Multi-Court Time Matrix
          </p>
          <span className="text-xs" style={{ color: archetype.muted }}>
            Compare open hours side-by-side
          </span>
        </div>

        <div className="overflow-x-auto border bg-[#F8FAFC]" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-white" style={{ borderColor: archetype.border }}>
                <th className="p-3 font-bold text-[#64748B]" style={{ fontFamily: archetype.monoFont }}>TIME</th>
                {courtsToShow.map((court) => (
                  <th key={court.id} className="border-l p-3 font-bold" style={{ borderColor: archetype.border }}>
                    {court.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uniqueTimes.map((time) => (
                <tr key={time} className="border-b last:border-b-0" style={{ borderColor: archetype.border }}>
                  <td className="bg-white p-3 font-bold tabular-nums" style={{ fontFamily: archetype.monoFont }}>
                    {formatShortTime(time)}
                  </td>
                  {courtsToShow.map((court) => {
                    const slot = booking.slots.find((s) => s.courtId === court.id && s.startTime === time);
                    const available = slot && slot.status === 'available';
                    const selected = slot && booking.selectedSlot?.slotId === slot.slotId;
                    return (
                      <td key={court.id} className="border-l p-2" style={{ borderColor: archetype.border }}>
                        {slot ? (
                          <button
                            type="button"
                            disabled={!available}
                            onClick={() => booking.setSelectedSlotId(slot.slotId)}
                            className="flex min-h-10 w-full items-center justify-between rounded border px-3 text-xs font-semibold tabular-nums transition-colors disabled:opacity-35"
                            style={{
                              borderColor: selected ? accent : archetype.border,
                              backgroundColor: selected ? accent : '#FFFFFF',
                              color: selected ? accentFg : archetype.text,
                              fontFamily: archetype.monoFont,
                            }}
                          >
                            <span>{available ? `₹${slot.priceRupees}` : slot.status}</span>
                            <span className="text-[10px]">{available ? 'OPEN' : ''}</span>
                          </button>
                        ) : (
                          <span className="px-2 text-[#94A3B8]">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div className="border bg-[#F8FAFC] p-4 sm:p-6" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
            {data.bookingSlot ? (
              data.bookingSlot
            ) : (
              <div>
                <h2 className="text-base font-bold">Venue overview &amp; court specs</h2>
                <p className="mt-2 text-sm leading-6" style={{ color: archetype.muted }}>
                  {buildTemplateAutoAbout(data)}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {data.facilities.map((facility) => (
                    <span key={facility} className="border bg-white px-3 py-1 text-xs font-medium" style={{ borderColor: archetype.border }}>
                      {facility}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={booking.selectedSlot?.priceRupees ?? data.startingPriceRupees}
            courtName={booking.selectedSlot?.courtName || courtsToShow[0]?.name || 'Court 1'}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
            defaultPlayers={4}
          />
        </div>
      </section>

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
