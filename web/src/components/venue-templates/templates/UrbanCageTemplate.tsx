'use client';

import * as React from 'react';
import { Flame, MapPin, ShieldCheck, Zap } from 'lucide-react';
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

/** 3. Urban Cage - Street Neo-Brutalist Stadium Club with marquee ticker, 2px solid borders, 4px hard shadow & 360/Map hero. */
export function UrbanCageTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['urban-cage'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

  const aboutText = buildTemplateAutoAbout(data);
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
      <div
        className="overflow-hidden border-b-2 border-[#09090B] py-2 text-[11px] font-black uppercase tracking-[0.18em]"
        style={{ backgroundColor: accent, color: accentFg }}
      >
        <div className="bt-marquee-track gap-8">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-8 px-4" aria-hidden={dup === 1}>
              <span>OPEN TILL LATE</span>
              <span>•</span>
              <span>INSTANT 5-min SLOT HOLD</span>
              <span>•</span>
              <span>PAY AT VENUE OR DIRECT UPI</span>
              <span>•</span>
              <span>ZERO BOOKING COMMISSION</span>
              <span>•</span>
            </div>
          ))}
        </div>
      </div>

      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} activePageId="home" />

      <section className="mx-auto max-w-6xl px-3.5 py-7 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
          <div
            className="flex min-w-0 flex-col justify-between border-2 border-[#09090B] bg-white p-5 sm:p-7"
            style={{ boxShadow: '4px 4px 0px #09090B', borderRadius: archetype.radius }}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {data.sports.slice(0, 3).map((sport) => (
                  <span
                    key={sport}
                    className="border-2 border-[#09090B] px-2.5 py-0.5 text-[11px] font-black uppercase"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    {sportName(sport)}
                  </span>
                ))}
                {data.isVerified ? (
                  <span className="inline-flex items-center gap-1 border-2 border-[#09090B] bg-white px-2.5 py-0.5 text-[11px] font-black uppercase">
                    <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
                  </span>
                ) : null}
              </div>

              <h1
                className="mt-4 text-4xl font-bold uppercase leading-[0.95] tracking-tight sm:text-6xl"
                style={{ fontFamily: archetype.headingFont }}
              >
                {data.name}
              </h1>

              <p className="mt-3 flex items-center gap-1.5 text-xs font-bold uppercase text-[#3F3F46]">
                <MapPin className="size-4" aria-hidden />
                {[data.locality, data.city].filter(Boolean).join(', ')}
              </p>
              <p className="mt-3 text-sm leading-6 text-[#3F3F46]">{aboutText}</p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#09090B] pt-4">
              <div>
                <p className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#3F3F46]">
                  <Flame className="size-3.5" aria-hidden /> Base cage rate
                </p>
                <p className="text-2xl font-black tabular-nums">
                  ₹{data.startingPriceRupees}
                  <span className="text-xs font-bold uppercase text-[#3F3F46]"> / hr</span>
                </p>
              </div>
              <a
                href="#slots"
                className="inline-flex min-h-12 items-center justify-center border-2 border-[#09090B] px-5 text-xs font-black uppercase"
                style={{ backgroundColor: accent, color: accentFg, boxShadow: '3px 3px 0px #09090B' }}
              >
                <Zap className="mr-1.5 size-4" aria-hidden /> Lock cage slot
              </a>
            </div>
          </div>

          <VenueMediaShowcase
            data={data}
            archetype={archetype}
            accent={accent}
            heightClass="min-h-[300px] sm:min-h-[390px]"
            showOverlayHeader={false}
          />
        </div>

        <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-5" />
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
              className="min-w-0 border-2 border-[#09090B] bg-white p-4 sm:p-6"
              style={{ boxShadow: '4px 4px 0px #09090B', borderRadius: archetype.radius }}
            >
              <div>
                <h2 className="text-2xl font-bold uppercase" style={{ fontFamily: archetype.headingFont }}>
                  Pick a time slot
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-2.5 min-[375px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6">
                  {booking.courtSlots.map((slot) => {
                    const selected = booking.selectedSlot?.slotId === slot.slotId;
                    const disabled = slot.status !== 'available';
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        disabled={disabled}
                        onClick={() => booking.setSelectedSlotId(slot.slotId)}
                        className="flex min-h-14 flex-col justify-between border-2 border-[#09090B] p-2.5 text-left transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-40"
                        style={{
                          borderRadius: '6px',
                          backgroundColor: selected ? accent : '#FFFFFF',
                          color: selected ? accentFg : '#09090B',
                          boxShadow: selected ? '3px 3px 0px #09090B' : 'none',
                        }}
                      >
                        <span className="text-[11px] font-black" style={{ fontFamily: archetype.monoFont }}>
                          {formatShortTime(slot.startTime)}
                        </span>
                        <span className="text-xs font-bold tabular-nums">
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
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '8:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
              className="border-2 border-[#09090B] shadow-[4px_4px_0px_#09090B]"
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
