'use client';

import * as React from 'react';
import { Camera, Moon, ShieldCheck, Star, Sun, Sunset, Zap } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { VENUE_ARCHETYPES, contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { formatShortTime, useVenueBooking } from '@/lib/venue-templates/hooks';
import {
  buildTemplateAutoAbout,
  TemplateStickySlotBar,
  VenueExplorePagesStrip,
  VenueOptionalSections,
  VenueQuickSpecStrip,
  VenueSubdomainFooter,
  VenueSubdomainHeader,
  type VenueTemplateData,
} from '../shared/TemplateChrome';
import { VenueMediaShowcase } from '../shared/VenueMediaShowcase';

/** 8. Express Counter - Fast mobile app sheet UI with 7-day carousel, collapsible Photos/360/Map drawer & glassmorphic sticky checkout bar. */
export function ExpressCounterTemplate({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES['express-counter'];
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const [showMedia, setShowMedia] = React.useState(false);
  const booking = useVenueBooking({
    venueSlug: data.slug,
    courts: data.courts,
    basePriceRupees: data.startingPriceRupees,
    weekendPriceRupees: data.weekendPriceRupees,
    preview: data.preview,
  });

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
      className="min-h-screen pb-24"
    >
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} compact activePageId="home" />

      <section id="slots" className="mx-auto max-w-6xl scroll-mt-20 px-3 py-5 sm:px-6">
        <div
          className="mb-4 space-y-3 rounded-2xl border bg-white p-4"
          style={{ borderColor: archetype.border }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold sm:text-xl" style={{ fontFamily: archetype.headingFont }}>
                  {data.name}
                </h1>
                {data.isVerified ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    <ShieldCheck className="size-3" aria-hidden /> Verified
                  </span>
                ) : null}
                {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden />
                    {Number(data.rating).toFixed(1)}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {[data.locality, data.city].filter(Boolean).join(', ')} •{' '}
                {data.sports.slice(0, 2).map((s) => sportName(s)).join(', ')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMedia((v) => !v)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold"
                style={{ borderColor: archetype.border, color: archetype.text }}
              >
                <Camera className="size-3.5" style={{ color: accent }} aria-hidden />
                {showMedia ? 'Hide tour' : data.panorama360Url ? 'Photos · 360° · Map' : 'Photos · Map'}
              </button>
              <span
                className="inline-flex min-h-10 items-center gap-1 rounded-full bg-emerald-500/10 px-3 text-xs font-bold tabular-nums"
                style={{ color: accent }}
              >
                <Zap className="size-3.5" aria-hidden /> ₹{data.startingPriceRupees}/hr
              </span>
            </div>
          </div>

          <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} />

          {showMedia ? (
            <div className="pt-1">
              <VenueMediaShowcase
                data={data}
                archetype={archetype}
                accent={accent}
                heightClass="min-h-[260px] sm:min-h-[320px]"
                showOverlayHeader={false}
              />
            </div>
          ) : null}
        </div>

        {data.bookingSlot ? (
          <div className="min-w-0">{data.bookingSlot}</div>
        ) : (
          <div className="space-y-4">
            <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto pb-1">
              {booking.dates.map((d) => {
                const active = booking.selectedDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => booking.setSelectedDate(d.iso)}
                    className="flex min-h-14 min-w-[68px] shrink-0 snap-start flex-col items-center justify-center rounded-xl border px-3 py-2 text-center"
                    style={{
                      borderColor: active ? accent : archetype.border,
                      backgroundColor: active ? accent : '#FFFFFF',
                      color: active ? accentFg : archetype.text,
                    }}
                  >
                    <span className="text-[10px] font-bold uppercase">{d.dayShort}</span>
                    <span className="text-base font-bold tabular-nums">{d.dayNum}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All hours', icon: Zap },
                { id: 'morning', label: 'Morning', icon: Sun },
                { id: 'afternoon', label: 'Afternoon', icon: Sunset },
                { id: 'night', label: 'Floodlight Night', icon: Moon },
              ].map((pill) => {
                const active = booking.periodFilter === pill.id;
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => booking.setPeriodFilter(pill.id as typeof booking.periodFilter)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold sm:min-h-9"
                    style={{
                      borderColor: active ? accent : archetype.border,
                      backgroundColor: active ? accent : '#FFFFFF',
                      color: active ? accentFg : '#475569',
                    }}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {booking.courtSlots.map((slot) => {
                const selected = booking.selectedSlot?.slotId === slot.slotId;
                const disabled = slot.status !== 'available';
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    disabled={disabled}
                    onClick={() => booking.setSelectedSlotId(slot.slotId)}
                    className="flex min-h-14 items-center justify-between rounded-xl border bg-white px-3.5 py-3 text-left transition-all disabled:opacity-40"
                    style={{
                      borderColor: selected ? accent : archetype.border,
                      backgroundColor: selected ? accent : '#FFFFFF',
                      color: selected ? accentFg : archetype.text,
                    }}
                  >
                    <div>
                      <p className="text-xs font-bold tabular-nums">{formatShortTime(slot.startTime)}</p>
                      <p className="text-[10px] opacity-75">{slot.courtName}</p>
                    </div>
                    <span className="text-sm font-bold tabular-nums">
                      {disabled ? slot.status : `₹${slot.priceRupees}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!data.bookingSlot ? (
          <div className="mt-5">
            <SquadSplitCard
              mode="preview"
              venueName={data.name}
              venueUrl={data.venueUrl}
              totalPriceRupees={activePrice}
              slotTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : '7:00 PM'}
              googleMapsUrl={data.googleMapsDirectionsUrl || data.googleMapsUrl}
              compact
            />
          </div>
        ) : null}

        <p className="mt-4 text-xs leading-5 text-[#64748B]">{buildTemplateAutoAbout(data)}</p>
      </section>

      {!data.bookingSlot ? (
        <TemplateStickySlotBar
          selectedTime={booking.selectedSlot ? formatShortTime(booking.selectedSlot.startTime) : 'Pick a slot'}
          priceRupees={activePrice}
          accent={accent}
        />
      ) : null}

      <VenueExplorePagesStrip data={data} archetype={archetype} accent={accent} />
      <VenueOptionalSections data={data} archetype={archetype} accent={accent} />
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
