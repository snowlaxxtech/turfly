'use client';

import * as React from 'react';
import { MapPin, ShieldCheck, Ticket } from 'lucide-react';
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

/** 6. Arena Ticket - Broadcast & Match-Pass Stadium UI with interactive Photos/360/Map stage, scoreboard telemetry & perforated match tickets. */
export function ArenaTicketTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['arena-ticket'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const groundSize = data.proSpecs?.groundSize || '90x50 ft';
  const roofHeight = data.proSpecs?.roofHeight || '35 ft';
  const turfSurface = data.proSpecs?.turfSurface || 'FIFA 50mm';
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
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} activePageId="home" />

      <section className="mx-auto max-w-6xl space-y-5 px-3.5 py-7 sm:px-6">
        <div
          className="overflow-hidden border p-5 sm:p-7"
          style={{
            backgroundColor: archetype.surface,
            borderColor: archetype.border,
            borderRadius: archetype.radius,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: accent, color: accentFg, fontFamily: archetype.monoFont }}
                >
                  MATCH-PASS LIVE
                </span>
                {data.isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                    <ShieldCheck className="size-3" style={{ color: accent }} aria-hidden /> Verified Arena
                  </span>
                ) : null}
              </div>
              <h1 className="mt-3 text-3xl font-bold sm:text-5xl" style={{ fontFamily: archetype.headingFont }}>
                {data.name}
              </h1>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                <MapPin className="size-3.5" style={{ color: accent }} aria-hidden />
                {[data.locality, data.city].filter(Boolean).join(', ')} •{' '}
                {data.sports.slice(0, 3).map((s) => sportName(s)).join(' / ')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ['SIZE', groundSize],
                ['ROOF', roofHeight],
                ['TURF', turfSurface],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-lg border border-white/10 bg-[#111827] px-3 py-2.5"
                  style={{ fontFamily: archetype.monoFont }}
                >
                  <p className="text-[9px] font-bold tracking-widest text-[#9CA3AF]">{label}</p>
                  <p className="mt-1 text-xs font-bold text-white">{val}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 max-w-3xl text-sm leading-6 text-[#9CA3AF]">{buildTemplateAutoAbout(data)}</p>
          <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-4" />
        </div>

        <VenueMediaShowcase
          data={data}
          archetype={archetype}
          accent={accent}
          heightClass="min-h-[290px] sm:min-h-[380px]"
          showOverlayHeader={false}
        />
      </section>

      <VenueCourtCards
        data={data}
        archetype={archetype}
        accent={accent}
        selectedCourtId={booking.selectedCourtId}
        onSelectCourt={booking.setSelectedCourtId}
      />

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-5 sm:px-6">
        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div
              className="min-w-0 border p-4 sm:p-6"
              style={{
                backgroundColor: archetype.surface,
                borderColor: archetype.border,
                borderRadius: archetype.radius,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                    <Ticket className="size-5" style={{ color: accent }} aria-hidden />
                    Match Pass Slots
                  </h2>
                  <span className="text-xs text-[#9CA3AF]" style={{ fontFamily: archetype.monoFont }}>
                    PERFORATED PASSES
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {booking.courtSlots.map((slot) => {
                    const selected = booking.selectedSlot?.slotId === slot.slotId;
                    const disabled = slot.status !== 'available';
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        disabled={disabled}
                        onClick={() => booking.setSelectedSlotId(slot.slotId)}
                        className="relative flex flex-col justify-between overflow-hidden rounded-xl border text-left transition-all disabled:opacity-40"
                        style={{
                          borderColor: selected ? accent : 'rgba(255,255,255,0.14)',
                          backgroundColor: selected ? accent : '#111827',
                          color: selected ? accentFg : archetype.text,
                        }}
                      >
                        <div className="flex items-center justify-between px-4 py-3">
                          <span className="text-sm font-bold" style={{ fontFamily: archetype.monoFont }}>
                            {formatShortTime(slot.startTime)}
                          </span>
                          <span className="text-[10px] font-bold uppercase opacity-75">
                            {slot.courtName}
                          </span>
                        </div>
                        <div className="relative flex items-center">
                          <span
                            aria-hidden
                            className="size-3 -translate-x-1.5 rounded-full"
                            style={{ backgroundColor: archetype.surface }}
                          />
                          <div className="flex-1 border-t border-dashed border-current opacity-30" />
                          <span
                            aria-hidden
                            className="size-3 translate-x-1.5 rounded-full"
                            style={{ backgroundColor: archetype.surface }}
                          />
                        </div>
                        <div className="flex items-center justify-between px-4 py-2.5 text-xs font-bold tabular-nums">
                          <span>{disabled ? slot.status.toUpperCase() : `₹${slot.priceRupees}`}</span>
                          <span className="text-[10px] uppercase opacity-80">
                            {disabled ? 'CLOSED' : selected ? 'SELECTED' : 'PASS READY'}
                          </span>
                        </div>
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
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '8:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
              className="border-white/15 bg-[#1F2937] text-white"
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
