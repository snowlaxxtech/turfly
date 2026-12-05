'use client';

import * as React from 'react';
import { MapPin, ShieldCheck, Users } from 'lucide-react';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, usePriceSplit, useVenueBooking } from '@/lib/venue-templates/hooks';
import {
  buildTemplateAutoAbout,
  VenueOptionalSections,
  VenueSubdomainFooter,
  VenueSubdomainHeader,
  type VenueTemplateData,
} from '../shared/TemplateChrome';

/** 5. Sunday League - Warm Tactile Community with 3-photo asymmetric masonry hero & Per-Player Cost Calculator strip. */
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
  const photos = [data.coverImage, ...data.galleryImages].filter((u): u is string => Boolean(u));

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

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {data.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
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

            <div className="flex flex-wrap gap-2">
              {data.facilities.map((facility) => (
                <span key={facility} className="rounded-full border border-[#E5DFD3] bg-white px-3.5 py-1.5 text-xs font-semibold">
                  {facility}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div
              className="col-span-2 aspect-[16/10] overflow-hidden rounded-[24px] bg-white p-2 sm:col-span-1 sm:row-span-2 sm:aspect-auto sm:h-full"
              style={{ border: `1px solid ${archetype.border}` }}
            >
              {photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photos[0]} alt={data.name} className="h-full w-full rounded-[18px] object-cover" />
              ) : (
                <div
                  className="flex h-full min-h-[160px] items-end rounded-[18px] p-5"
                  style={{ background: `linear-gradient(135deg, ${accent}22, ${accent}55)` }}
                >
                  <p className="text-lg font-bold" style={{ fontFamily: archetype.headingFont }}>
                    Matchday Ready
                  </p>
                </div>
              )}
            </div>
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/3] overflow-hidden rounded-[24px] bg-white p-2"
                style={{ border: `1px solid ${archetype.border}` }}
              >
                {photos[idx] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photos[idx]} alt="" className="h-full w-full rounded-[18px] object-cover" />
                ) : (
                  <div
                    className="flex h-full flex-col justify-between rounded-[18px] p-3"
                    style={{ backgroundColor: '#F5F2EB' }}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                      {idx === 1 ? 'Hourly Rate' : 'Courts'}
                    </span>
                    <span className="text-lg font-bold tabular-nums" style={{ color: accent }}>
                      {idx === 1 ? `₹${data.startingPriceRupees}/hr` : `${data.courts.length || 1} Active`}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border bg-white p-5"
          style={{ borderColor: archetype.border }}
        >
          <div className="flex items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-2xl"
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
                className="rounded-full border px-3 py-1.5 text-xs font-bold"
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

      <section id="slots" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div className="rounded-[24px] border bg-white p-5 sm:p-6" style={{ borderColor: archetype.border }}>
            {data.bookingSlot ? (
              data.bookingSlot
            ) : (
              <div>
                <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                  Select your match slot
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
            )}
          </div>

          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={activePrice}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
            className="rounded-[24px]"
          />
        </div>
      </section>

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
