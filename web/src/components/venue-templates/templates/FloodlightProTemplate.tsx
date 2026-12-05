'use client';

import * as React from 'react';
import { CalendarDays, Clock, MapPin, ShieldCheck, Sparkles, Zap } from 'lucide-react';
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

/** 1. Floodlight Pro - Dark Neon Glassmorphism with 2-col split hero & Tonight's Open Slots picker. */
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
          backgroundImage: `radial-gradient(circle at 15% 10%, ${accent}22, transparent 42%), radial-gradient(circle at 85% 20%, rgba(56, 189, 248, 0.12), transparent 40%)`,
          color: archetype.text,
          fontFamily: archetype.bodyFont,
        } as React.CSSProperties
      }
      className="min-h-screen"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} />

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
          <div
            className="relative flex min-h-[300px] flex-col justify-end overflow-hidden border p-6 sm:min-h-[380px] sm:p-8"
            style={{
              borderColor: archetype.border,
              borderRadius: archetype.radius,
              backgroundColor: '#111827',
            }}
          >
            {data.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.coverImage}
                alt={data.name}
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
            ) : (
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 80% 15%, ${accent}33, transparent 52%), linear-gradient(135deg, #090D16 0%, #111827 100%)`,
                }}
              />
            )}
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#090D16]/60 to-transparent"
            />
            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {data.isVerified ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
                  </span>
                ) : null}
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md"
                  style={{ borderColor: archetype.border, backgroundColor: archetype.surface }}
                >
                  <Zap className="size-3.5" style={{ color: accent }} aria-hidden />
                  From ₹{data.startingPriceRupees}/hr
                </span>
              </div>

              <h1
                className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl"
                style={{ fontFamily: archetype.headingFont }}
              >
                {data.name}
              </h1>

              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm" style={{ color: archetype.muted }}>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" style={{ color: accent }} aria-hidden />
                  {[data.locality, data.city].filter(Boolean).join(', ')}
                </span>
                <span>{data.sports.slice(0, 3).map((s) => sportName(s)).join(' • ')}</span>
              </p>
            </div>
          </div>

          <div
            className="flex flex-col justify-between border p-5 backdrop-blur-md sm:p-6"
            style={{
              backgroundColor: archetype.surface,
              borderColor: archetype.border,
              borderRadius: archetype.radius,
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                  <Sparkles className="size-3.5" aria-hidden /> Tonight&apos;s Open Slots
                </p>
                <span className="text-[11px]" style={{ fontFamily: archetype.monoFont, color: archetype.muted }}>
                  10-MIN HOLD
                </span>
              </div>
              <p className="mt-1 text-xs" style={{ color: archetype.muted }}>
                Tap an open floodlight slot to preview per-player split or lock it now.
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
                        backgroundColor: selected ? accent : 'rgba(255,255,255,0.03)',
                        color: selected ? accentFg : archetype.text,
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
                <span style={{ color: archetype.muted }}>Per player (5v5 • 10 players)</span>
                <span className="text-sm font-bold tabular-nums" style={{ color: accent }}>
                  ₹{Math.ceil(activePrice / 10)} / head
                </span>
              </div>
              <a
                href="#slots"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                <Clock className="size-4" aria-hidden />
                {booking.selectedSlot
                  ? `Book ${formatShortTime(booking.selectedSlot.startTime)} slot`
                  : 'See all live slots'}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div
          className="grid gap-6 border p-6 backdrop-blur-md md:grid-cols-[1.2fr_0.8fr]"
          style={{ backgroundColor: archetype.surface, borderColor: archetype.border, borderRadius: archetype.radius }}
        >
          <div>
            <h2 className="text-lg font-bold" style={{ fontFamily: archetype.headingFont }}>
              Ground details
            </h2>
            <p className="mt-2 text-sm leading-6" style={{ color: archetype.muted }}>
              {aboutText}
            </p>
          </div>
          <div className="flex flex-wrap content-start gap-2">
            {data.facilities.map((facility) => (
              <span
                key={facility}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{ borderColor: archetype.border, backgroundColor: 'rgba(255,255,255,0.03)' }}
              >
                {facility}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="slots" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div
            className="border p-4 backdrop-blur-md sm:p-6"
            style={{ backgroundColor: archetype.surface, borderColor: archetype.border, borderRadius: archetype.radius }}
          >
            {data.bookingSlot ? (
              data.bookingSlot
            ) : (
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
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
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
            )}
          </div>

          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={activePrice}
            courtName={booking.selectedSlot?.courtName || data.courts[0]?.name || 'Court 1'}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
            className="border-white/10 bg-white/[0.04] text-white"
          />
        </div>
      </section>

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
