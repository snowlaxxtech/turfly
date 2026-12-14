'use client';

import * as React from 'react';
import { CalendarDays, Clock, Sparkles } from 'lucide-react';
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

/** 1. Floodlight Pro - Dark Neon Glassmorphism Stadium Club with subtle emerald glow borders, 360/Map hero hub & Tonight's Open Slots. */
export function FloodlightProTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['floodlight-pro'];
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
  const aboutText = buildTemplateAutoAbout(data);

  return (
    <div
      style={
        {
          '--venue-accent': accent,
          backgroundColor: archetype.bg,
          backgroundImage: `radial-gradient(circle at 15% 10%, ${accent}26, transparent 42%), radial-gradient(circle at 85% 20%, rgba(56, 189, 248, 0.14), transparent 40%)`,
          color: archetype.text,
          fontFamily: archetype.bodyFont,
        } as React.CSSProperties
      }
      className="min-h-screen"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} activePageId="home" />

      <section className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 sm:py-9">
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch">
          <div
            className="min-w-0 rounded-[18px] p-[1px]"
            style={{
              background: `linear-gradient(135deg, ${accent}66 0%, rgba(255,255,255,0.12) 45%, ${accent}33 100%)`,
              boxShadow: `0 20px 55px -24px ${accent}55`,
            }}
          >
            <VenueMediaShowcase
              data={data}
              archetype={archetype}
              accent={accent}
              heightClass="min-h-[320px] sm:min-h-[410px]"
              className="h-full border-0"
            />
          </div>

          <div
            className="flex min-w-0 flex-col justify-between border p-5 backdrop-blur-xl sm:p-6"
            style={{
              backgroundColor: 'rgba(15, 23, 38, 0.72)',
              borderColor: `${accent}44`,
              borderRadius: archetype.radius,
              boxShadow: `0 0 36px -18px ${accent}66`,
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <p
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                  style={{ color: accent }}
                >
                  <Sparkles className="size-3.5" aria-hidden /> Tonight&apos;s Floodlight Slots
                </p>
                <span
                  className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                  style={{
                    fontFamily: archetype.monoFont,
                    borderColor: `${accent}44`,
                    color: accent,
                  }}
                >
                  5-min HOLD
                </span>
              </div>
              <p className="mt-1.5 text-xs" style={{ color: archetype.muted }}>
                Tap an open evening slot to preview per-player split or lock it now with UPI.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {booking.nightOpenSlots.map((slot) => {
                  const selected = booking.selectedSlot?.slotId === slot.slotId;
                  return (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => booking.setSelectedSlotId(slot.slotId)}
                      className="flex min-h-14 flex-col justify-between border px-3.5 py-2.5 text-left transition-all"
                      style={{
                        borderRadius: '12px',
                        borderColor: selected ? accent : archetype.border,
                        backgroundColor: selected ? accent : 'rgba(255,255,255,0.04)',
                        color: selected ? accentFg : archetype.text,
                        boxShadow: selected ? `0 0 22px -6px ${accent}` : undefined,
                      }}
                    >
                      <span className="text-xs font-bold" style={{ fontFamily: archetype.monoFont }}>
                        {formatShortTime(slot.startTime)}
                      </span>
                      <span className="text-xs font-semibold tabular-nums opacity-85">
                        ₹{slot.priceRupees}/hr
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: archetype.border }}>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: archetype.muted }}>Per player (5v5 · 10 players)</span>
                <span className="text-sm font-bold tabular-nums" style={{ color: accent }}>
                  ₹{Math.ceil(activePrice / 10)} / head
                </span>
              </div>
              <a
                href="#slots"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: accent,
                  color: accentFg,
                  boxShadow: `0 10px 25px -10px ${accent}`,
                }}
              >
                <Clock className="size-4" aria-hidden />
                {booking.selectedSlot
                  ? `Lock ${formatShortTime(booking.selectedSlot.startTime)} slot`
                  : 'See all live slots'}
              </a>
            </div>
          </div>
        </div>

        <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-5" />
      </section>

      <section id="about" className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6">
        <div
          className="grid gap-6 border p-5 backdrop-blur-md md:grid-cols-[1.25fr_0.75fr] sm:p-6"
          style={{
            backgroundColor: archetype.surface,
            borderColor: archetype.border,
            borderRadius: archetype.radius,
          }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: accent }}>
              Stadium Overview
            </p>
            <h2 className="mt-1 text-lg font-bold sm:text-xl" style={{ fontFamily: archetype.headingFont }}>
              Built for fast floodlight matches
            </h2>
            <p className="mt-2 text-sm leading-6" style={{ color: archetype.muted }}>
              {aboutText}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 self-start">
            {[
              ['Surface', data.proSpecs?.turfSurface || 'FIFA 50mm'],
              ['Pitch Size', data.proSpecs?.groundSize || 'Pro Arena'],
              ['Base Rate', `₹${data.startingPriceRupees}/hr`],
              ['Arenas', `${data.courts.length || 1} Active`],
            ].map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl border p-3"
                style={{ borderColor: archetype.border, backgroundColor: 'rgba(255,255,255,0.03)' }}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: archetype.muted }}>
                  {label}
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums">{val}</p>
              </div>
            ))}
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

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-6 sm:px-6">
        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div
              className="min-w-0 border p-4 backdrop-blur-md sm:p-6"
              style={{
                backgroundColor: archetype.surface,
                borderColor: `${accent}33`,
                borderRadius: archetype.radius,
              }}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                    Live slot calendar
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: archetype.muted }}>
                    <CalendarDays className="size-4" style={{ color: accent }} aria-hidden />
                    {data.courts.length} {data.courts.length === 1 ? 'court' : 'courts'} active
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 min-[375px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6">
                  {booking.courtSlots.map((slot) => {
                    const selected = booking.selectedSlot?.slotId === slot.slotId;
                    const disabled = slot.status !== 'available';
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        disabled={disabled}
                        onClick={() => booking.setSelectedSlotId(slot.slotId)}
                        className="flex min-h-14 flex-col justify-between border p-2.5 text-left transition-all disabled:opacity-40"
                        style={{
                          borderRadius: '12px',
                          borderColor: selected ? accent : archetype.border,
                          backgroundColor: selected ? accent : 'rgba(255,255,255,0.04)',
                          color: selected ? accentFg : archetype.text,
                        }}
                      >
                        <span className="text-[11px] font-bold" style={{ fontFamily: archetype.monoFont }}>
                          {formatShortTime(slot.startTime)}
                        </span>
                        <span className="text-xs font-semibold tabular-nums">
                          {disabled ? slot.status.toUpperCase() : `₹${slot.priceRupees}`}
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
              courtName={booking.selectedSlot?.courtName || data.courts[0]?.name || 'Court 1'}
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
              className="border-white/10 bg-white/[0.04] text-white"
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
