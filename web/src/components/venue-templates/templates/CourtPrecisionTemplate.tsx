'use client';

import * as React from 'react';
import { CalendarDays, MapPin, ShieldCheck, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, useVenueBooking } from '@/lib/venue-templates/hooks';
import {
  buildTemplateAutoAbout,
  readableAccentInk,
  TemplateStickySlotBar,
  VenueCourtCards,
  VenueExplorePagesStrip,
  VenueOptionalSections,
  VenueQuickSpecStrip,
  VenueSubdomainFooter,
  VenueSubdomainHeader,
  type VenueTemplateData,
} from '../shared/TemplateChrome';
import { VenueMediaShowcase } from '../shared/VenueMediaShowcase';

/** 4. Court Precision - Swiss Minimal Grid placing Multi-Court Time Matrix above fold, paired with interactive 360/Map stage. */
export function CourtPrecisionTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['court-precision'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const accentInk = readableAccentInk(accent, archetype.mode);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const courtsToShow = React.useMemo(
    () => (data.courts.length > 0 ? data.courts : [{ id: 'court-1', name: 'Court 1', sports: data.sports, durationMinutes: 60 }]),
    [data.courts, data.sports],
  );
  const uniqueTimes = React.useMemo(
    () => Array.from(new Set(booking.slots.map((s) => s.startTime))).slice(0, 8),
    [booking.slots],
  );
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
      className="min-h-screen"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} compact activePageId="home" />

      <section className="mx-auto max-w-6xl border-b px-3.5 py-5 sm:px-6 sm:py-8" style={{ borderColor: archetype.border }}>
        <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div className="min-w-0 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: archetype.muted }}>
              {data.isVerified ? (
                <span className="inline-flex items-center gap-1 font-bold" style={{ color: accentInk }}>
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Arena
                </span>
              ) : null}
              {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  {Number(data.rating).toFixed(1)}
                </span>
              ) : null}
              <span>{data.sports.slice(0, 3).map((s) => sportName(s)).join(' / ')}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" style={{ color: accentInk }} aria-hidden /> {[data.locality, data.city].filter(Boolean).join(', ')}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl" style={{ fontFamily: archetype.headingFont }}>
              {data.name}
            </h1>
            <p className="text-sm leading-6" style={{ color: archetype.muted }}>
              {buildTemplateAutoAbout(data)}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href="#slots"
                className="inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-xs font-bold transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                Book live slot
              </a>
              <span
                className="inline-flex min-h-11 items-center rounded-xl border px-3.5 text-xs font-bold tabular-nums"
                style={{ borderColor: archetype.border, fontFamily: archetype.monoFont }}
              >
                FROM ₹{data.startingPriceRupees}/HR · 0% FEE
              </span>
            </div>
            <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="pt-1" />
          </div>

          <div className="min-w-0">
            <VenueMediaShowcase
              data={data}
              archetype={archetype}
              accent={accent}
              heightClass="min-h-[260px] sm:min-h-[360px]"
              showOverlayHeader={false}
            />
          </div>
        </div>
      </section>

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-6 sm:px-6 sm:py-8">
        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: accentInk }}>
                <CalendarDays className="size-4" aria-hidden /> Multi-Court Time Matrix
              </p>
              <span className="text-xs" style={{ color: archetype.muted }}>
                Compare open hours side-by-side
              </span>
            </div>

            <div className="mobile-scroll-x border bg-[#F8FAFC]" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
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
                                className="flex min-h-11 w-full items-center justify-between rounded border px-3 text-xs font-semibold tabular-nums transition-colors disabled:opacity-35"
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

            <div className="mt-6">
              <SquadSplitCard
                mode="preview"
                venueName={data.name}
                venueUrl={data.venueUrl}
                totalPriceRupees={activePrice}
                courtName={booking.selectedSlot?.courtName || courtsToShow[0]?.name || 'Court 1'}
                slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
                googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
                defaultPlayers={4}
              />
            </div>
          </>
        )}
      </section>

      <VenueCourtCards
        data={data}
        archetype={archetype}
        accent={accent}
        selectedCourtId={booking.selectedCourtId}
        onSelectCourt={booking.setSelectedCourtId}
      />
      <VenueExplorePagesStrip data={data} archetype={archetype} accent={accent} />
      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />

      {!data.bookingSlot ? (
        <TemplateStickySlotBar
          selectedTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : null}
          priceRupees={activePrice}
          accent={accent}
        />
      ) : null}
    </div>
  );
}
