'use client';

import * as React from 'react';
import { MapPin, ShieldCheck, Star, Users } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, usePriceSplit, useVenueBooking } from '@/lib/venue-templates/hooks';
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

/** 5. Sunday League - Warm Tactile Community Club with interactive Photos/360/Map hero & Per-Player Cost Strip. */
export function SundayLeagueTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['sunday-league'];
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
  const split = usePriceSplit(activePrice, 10);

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

      <section className="mx-auto max-w-6xl px-3.5 py-7 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {data.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Club
                </span>
              ) : null}
              {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#1C1917]">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  {Number(data.rating).toFixed(1)}
                </span>
              ) : null}
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#57534E]">
                {data.sports.slice(0, 3).map((s) => sportName(s)).join(' • ')}
              </span>
            </div>

            <h1 className="text-3xl font-bold leading-tight sm:text-5xl" style={{ fontFamily: archetype.headingFont }}>
              {data.name}
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-[#57534E]">
              <MapPin className="size-4" style={{ color: accent }} aria-hidden />
              {[data.locality, data.city].filter(Boolean).join(', ')}
            </p>
            <p className="text-sm leading-6 text-[#57534E]">{buildTemplateAutoAbout(data)}</p>

            <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} />
          </div>

          <VenueMediaShowcase
            data={data}
            archetype={archetype}
            accent={accent}
            heightClass="min-h-[300px] sm:min-h-[390px]"
            showOverlayHeader={false}
          />
        </div>

        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border bg-white p-4 sm:p-5"
          style={{ borderColor: archetype.border }}
        >
          <div className="flex items-center gap-3">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-2xl"
              style={{ backgroundColor: `${accent}18`, color: accent }}
            >
              <Users className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#57534E]">Per-Player Cost Strip</p>
              <p className="text-base font-bold tabular-nums">
                ₹{activePrice} slot = <span style={{ color: accent }}>₹{split.perPlayerAmount} / player</span> ({split.playerCount} players)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {split.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => split.setPlayers(preset.players)}
                className="min-h-10 rounded-full border px-3.5 text-xs font-bold"
                style={{
                  borderColor: split.playerCount === preset.players ? accent : archetype.border,
                  backgroundColor: split.playerCount === preset.players ? accent : '#FFFFFF',
                  color: split.playerCount === preset.players ? accentFg : archetype.text,
                }}
              >
                {preset.label}
              </button>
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
            <div className="min-w-0 rounded-[24px] border bg-white p-4 sm:p-6" style={{ borderColor: archetype.border }}>
              <div>
                <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                  Select your match slot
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
                        className="flex min-h-14 flex-col justify-between rounded-2xl border p-2.5 text-left disabled:opacity-40"
                        style={{
                          borderColor: selected ? accent : archetype.border,
                          backgroundColor: selected ? accent : '#F5F2EB',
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
              className="rounded-[24px]"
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
