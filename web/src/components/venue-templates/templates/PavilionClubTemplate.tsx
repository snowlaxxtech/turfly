'use client';

import * as React from 'react';
import { Award, MapPin, ShieldCheck, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, useVenueBooking } from '@/lib/venue-templates/hooks';
import {
  buildTemplateAutoAbout,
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

/** 2. Pavilion Club - Daylight Editorial Heritage Club with jersey-crest framing, interactive Photos/360/Map stage & Tabular Rate Card. */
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
  const activePrice = booking.selectedSlot?.priceRupees ?? weekdayRate;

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
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} activePageId="home" />

      <section className="mx-auto max-w-6xl border-b px-3.5 py-7 sm:px-6 sm:py-10" style={{ borderColor: archetype.border }}>
        <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch">
          <div
            className="flex min-w-0 flex-col justify-between border border-double bg-white px-5 py-7 text-center sm:px-8 sm:py-9"
            style={{ borderColor: `${gold}66`, borderRadius: archetype.radius }}
          >
            <div>
              <div
                className="mx-auto inline-flex items-center gap-2 border px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em]"
                style={{ borderColor: gold, color: gold }}
              >
                <Award className="size-3.5" aria-hidden />
                {data.sports.slice(0, 2).map((s) => sportName(s)).join(' & ') || 'Sports Club'}
              </div>

              <h1
                className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl"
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
                    <ShieldCheck className="size-3.5" aria-hidden /> Verified Club
                  </span>
                ) : null}
                {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                  <span className="inline-flex items-center gap-1 font-bold">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                    {Number(data.rating).toFixed(1)}
                  </span>
                ) : null}
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <a
                href="#slots"
                className="inline-flex min-h-12 items-center justify-center px-6 text-xs font-bold transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent, color: accentFg, borderRadius: '8px' }}
              >
                Reserve court from ₹{weekdayRate}/hr
              </a>
              <a
                href="#pricing"
                className="inline-flex min-h-12 items-center justify-center border px-5 text-xs font-bold transition-colors hover:bg-[#FAF8F5]"
                style={{ borderColor: archetype.border, color: archetype.text, borderRadius: '8px' }}
              >
                View rate card
              </a>
            </div>
          </div>

          <VenueMediaShowcase
            data={data}
            archetype={archetype}
            accent={accent}
            heightClass="min-h-[300px] sm:min-h-[380px]"
            showOverlayHeader={false}
          />
        </div>

        <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-5" />
      </section>

      <section id="pricing" className="mx-auto max-w-6xl border-b px-3.5 py-8 sm:px-6" style={{ borderColor: archetype.border }}>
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

      <VenueCourtCards
        data={data}
        archetype={archetype}
        accent={accent}
        selectedCourtId={booking.selectedCourtId}
        onSelectCourt={booking.setSelectedCourtId}
      />

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-6 sm:px-6 sm:py-8">
        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <div className="min-w-0 border bg-white p-4 sm:p-6" style={{ borderColor: archetype.border, borderRadius: archetype.radius }}>
              <div>
                <h2 className="text-xl font-semibold" style={{ fontFamily: archetype.headingFont }}>
                  Court tee-sheet
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-2 min-[375px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6">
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
            </div>

            <SquadSplitCard
              mode="preview"
              venueName={data.name}
              venueUrl={data.venueUrl}
              totalPriceRupees={activePrice}
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
            />
          </div>
        )}
      </section>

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
