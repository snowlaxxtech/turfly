'use client';

import * as React from 'react';
import { Coffee, MapPin, ShieldCheck, Sun } from 'lucide-react';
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

/** 7. Sunset Social - Resort Editorial Lifestyle Club with rounded-full pills, arch hero photo, lifestyle tags. */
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
    data.facilities.length > 0 ? data.facilities : ['Paddle Rental Available', 'Coolers & Cafe', 'Shaded Lounge'];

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

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-4">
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
                  <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
                </span>
              ) : null}
            </div>

            <h1 className="text-4xl font-bold leading-tight sm:text-5xl" style={{ fontFamily: archetype.headingFont }}>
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
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DBD2] bg-[#F7EFEA] px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Coffee className="size-3.5" style={{ color: accent }} aria-hidden />
                  {tag}
                </span>
              ))}
            </div>

            <div className="pt-2">
              <a
                href="#slots"
                className="inline-flex min-h-12 items-center justify-center rounded-full px-7 text-xs font-bold"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                Reserve court from ₹{data.startingPriceRupees}/hr
              </a>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md space-y-3">
            <div className="overflow-hidden rounded-t-[180px] rounded-b-3xl border border-[#E8DBD2] bg-[#F7EFEA] p-3">
              {data.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.coverImage}
                  alt={data.name}
                  className="aspect-[4/5] w-full rounded-t-[168px] rounded-b-2xl object-cover"
                />
              ) : (
                <div
                  className="flex aspect-[4/5] flex-col justify-end rounded-t-[168px] rounded-b-2xl p-8"
                  style={{ background: `linear-gradient(160deg, ${accent}28 0%, ${olive}28 100%)` }}
                >
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: olive }}>
                    Social Courts &amp; Coffee
                  </p>
                  <p className="mt-1 text-2xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                    Golden hour sessions every day
                  </p>
                </div>
              )}
            </div>
            {data.galleryImages.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {data.galleryImages.slice(0, 3).map((src, idx) => (
                  <div key={src + idx} className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#E8DBD2] bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="h-full w-full rounded-xl object-cover" />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section id="slots" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div className="rounded-3xl border border-[#E8DBD2] bg-[#F7EFEA] p-5 sm:p-6">
            {data.bookingSlot ? (
              data.bookingSlot
            ) : (
              <div>
                <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                  Open court hours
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
            )}
          </div>

          <SquadSplitCard
            mode="preview"
            venueName={data.name}
            venueUrl={data.venueUrl}
            totalPriceRupees={booking.selectedSlot?.priceRupees ?? data.startingPriceRupees}
            slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '6:00 PM'}
            defaultPlayers={4}
            className="rounded-3xl bg-[#F7EFEA]"
          />
        </div>
      </section>

      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
