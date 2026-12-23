'use client';

import * as React from 'react';
import { Coffee, MapPin, ShieldCheck, Star, Sun } from 'lucide-react';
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
  VenueSubdomainFooter,
  VenueSubdomainHeader,
  type VenueTemplateData,
} from '../shared/TemplateChrome';
import { VenueMediaShowcase } from '../shared/VenueMediaShowcase';

/** 7. Sunset Social - Warm Terracotta & Sand Resort Club with rounded pill cards & interactive Photos/360/Map stage. */
export function SunsetSocialTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['sunset-social'];
  const accent = data.accentColor || archetype.defaultAccent;
  const olive = archetype.secondaryAccent || '#3F6212';
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const lifestyleTags =
    data.facilities.length > 0 ? data.facilities : ['Paddle Rental Available', 'Coolers & Cafe', 'Shaded Lounge', 'Parking'];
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

      <section className="mx-auto max-w-6xl px-3.5 py-7 sm:px-6 sm:py-11">
        <div className="grid gap-7 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{ backgroundColor: `${olive}18`, color: olive }}
              >
                <Sun className="size-3.5" aria-hidden />
                {data.sports.slice(0, 3).map((s) => sportName(s)).join(' • ')}
              </span>
              {data.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Club
                </span>
              ) : null}
              {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E8DBD2] bg-[#F7EFEA] px-3 py-1 text-xs font-bold">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  {Number(data.rating).toFixed(1)}
                </span>
              ) : null}
            </div>

            <h1 className="text-3xl font-bold leading-tight sm:text-5xl" style={{ fontFamily: archetype.headingFont }}>
              {data.name}
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-[#78716C]">
              <MapPin className="size-4" style={{ color: accent }} aria-hidden />
              {[data.locality, data.city].filter(Boolean).join(', ')}
            </p>
            <p className="text-sm leading-7 text-[#57534E]">{buildTemplateAutoAbout(data)}</p>

            <div className="flex flex-wrap gap-2">
              {lifestyleTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#E8DBD2] bg-[#F7EFEA] px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Coffee className="size-3.5" style={{ color: accent }} aria-hidden />
                  {tag}
                </span>
              ))}
            </div>

            <div className="pt-1">
              <a
                href="#slots"
                className="inline-flex min-h-12 items-center justify-center rounded-full px-7 text-xs font-bold"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                Reserve court from ₹{data.startingPriceRupees}/hr
              </a>
            </div>
          </div>

          <div className="min-w-0 rounded-[28px] border border-[#E8DBD2] bg-[#F7EFEA] p-2.5 sm:p-3">
            <VenueMediaShowcase
              data={data}
              archetype={archetype}
              accent={accent}
              heightClass="min-h-[310px] sm:min-h-[410px]"
              showOverlayHeader={false}
            />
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

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-6 sm:px-6 sm:py-7">
        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div className="min-w-0 rounded-3xl border border-[#E8DBD2] bg-[#F7EFEA] p-4 sm:p-6">
              <div>
                <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                  Open court hours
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
                        className="flex min-h-14 flex-col justify-between rounded-full border px-3 py-2 text-center disabled:opacity-40"
                        style={{
                          borderColor: selected ? accent : '#E8DBD2',
                          backgroundColor: selected ? accent : '#FFFFFF',
                          color: selected ? accentFg : archetype.text,
                        }}
                      >
                        <span className="text-[11px] font-bold tabular-nums">{formatShortTime(slot.startTime)}</span>
                        <span className="text-[11px] font-semibold tabular-nums">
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
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '6:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
              defaultPlayers={4}
              className="rounded-3xl bg-[#F7EFEA]"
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
