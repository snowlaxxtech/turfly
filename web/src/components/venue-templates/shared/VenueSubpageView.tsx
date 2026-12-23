'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Car,
  Clock,
  Compass,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { VenueSitePageId } from '@/lib/domain';
import { BRAND_CONFIG } from '@/config/brand';
import { sportName } from '@/lib/domain';
import { formatIndianPhone, phoneHref } from '@/components/venue-site/section-props';
import { resolveMapsHref } from '@/lib/maps';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import type { VenueArchetypeDefinition } from '@/lib/venue-templates/archetypes';
import { contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { cn } from '@/lib/utils';
import {
  buildTemplateAutoAbout,
  readableAccentInk,
  VenueCourtCards,
  VenueQuickSpecStrip,
  type VenueTemplateData,
} from './TemplateChrome';
import { VenueMediaShowcase } from './VenueMediaShowcase';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const PAGE_HEADINGS: Record<Exclude<VenueSitePageId, 'policies'>, { kicker: string; title: string; subtitle: string }> = {
  about: {
    kicker: 'Our Club',
    title: 'Built for daily matchdays',
    subtitle: 'Surface standards, club facilities, and direct booking with zero middleman fees.',
  },
  facilities: {
    kicker: 'Amenities & Gear',
    title: 'Facilities on site',
    subtitle: 'Everything players need from warm-up to full-time whistle.',
  },
  courts: {
    kicker: 'Arenas & Pitches',
    title: 'Courts & ground specifications',
    subtitle: 'Inspect pitch dimensions, supported sports, and instant hourly slot booking.',
  },
  pricing: {
    kicker: 'Rate Card',
    title: 'Transparent hourly pricing',
    subtitle: 'Zero BookTurfly booking commission. Split the slot cost across your squad in seconds.',
  },
  offers: {
    kicker: 'Club Deals',
    title: 'Active offers & passes',
    subtitle: 'Seasonal specials and off-peak deals set directly by the venue owner.',
  },
  gallery: {
    kicker: 'Photos & 360° Pitch Tour',
    title: 'Step onto the turf',
    subtitle: 'Explore daytime and floodlight photos, interactive 360° view, and location map.',
  },
  location: {
    kicker: 'Visit Us',
    title: 'Directions, parking & hours',
    subtitle: 'Navigate straight to the venue gate with live Google Maps and parking guidance.',
  },
  faq: {
    kicker: 'Help Center',
    title: 'Frequently asked questions',
    subtitle: 'Quick answers on shoes, rain policy, cancellations, and slot holds.',
  },
  terms: {
    kicker: 'Ground Terms',
    title: 'Booking & cancellation terms',
    subtitle: 'Clear booking, refund, and ground conduct rules for every match.',
  },
  privacy: {
    kicker: 'Player Privacy',
    title: 'How booking details are handled',
    subtitle: 'Public calendars never expose player numbers; match passes stay token-protected.',
  },
  contact: {
    kicker: 'Reach the Desk',
    title: 'Contact & tournament inquiries',
    subtitle: 'Call the ground desk directly for bulk corporate bookings, leagues, or quick questions.',
  },
};

export function VenueSubpageView({
  pageId,
  data,
  archetype,
}: {
  pageId: Exclude<VenueSitePageId, 'policies'>;
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
}) {
  const accent = data.accentColor || archetype.defaultAccent;
  const accentFg = contrastTextForHex(accent);
  const accentInk = readableAccentInk(accent, archetype.mode);
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const homeHref = base || '/';
  const heading = PAGE_HEADINGS[pageId];
  const isBrutalist = archetype.id === 'urban-cage';
  const weekdayRate = data.startingPriceRupees;
  const weekendRate = data.weekendPriceRupees || Math.round(weekdayRate * 1.25);
  const formattedPhone = formatIndianPhone(data.publicPhone);
  const tel = phoneHref(data.publicPhone);
  const directionsHref = resolveMapsHref({
    directions_url: data.googleMapsDirectionsUrl,
    google_maps_url: data.googleMapsUrl,
    lat: data.lat,
    lng: data.lng,
    name: data.name,
    address: data.address,
    city: data.city,
  });

  const allPhotos = React.useMemo(() => {
    const list: string[] = [];
    for (const src of [data.coverImage, ...data.galleryImages]) {
      if (src && !list.includes(src)) list.push(src);
    }
    return list;
  }, [data.coverImage, data.galleryImages]);

  const cardStyle: React.CSSProperties = {
    backgroundColor: isBrutalist ? '#FFFFFF' : archetype.surface,
    borderColor: isBrutalist ? '#09090B' : archetype.border,
    borderRadius: archetype.radius,
    boxShadow: isBrutalist ? '4px 4px 0px #09090B' : undefined,
  };

  return (
    <div className="pb-10">
      {/* Subpage Club Banner */}
      <section className="border-b" style={{ borderColor: archetype.border }}>
        <div className="mx-auto max-w-6xl px-3.5 py-7 sm:px-6 sm:py-10">
          <Link
            href={homeHref}
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold hover:underline"
            style={{ color: accentInk }}
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to {data.name}
          </Link>

          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: accentInk }}>
                {heading.kicker}
              </p>
              <h1 className="mt-1.5 text-3xl font-bold leading-tight sm:text-5xl" style={{ fontFamily: archetype.headingFont }}>
                {heading.title}
              </h1>
              <p className="mt-2 text-sm leading-6" style={{ color: archetype.muted }}>
                {heading.subtitle}
              </p>
            </div>

            <Link
              href={`${base || '/'}#slots`}
              className={cn(
                'inline-flex min-h-12 shrink-0 items-center justify-center gap-2 px-6 text-xs font-bold transition-opacity hover:opacity-90',
                isBrutalist ? 'border-2 border-[#09090B] uppercase' : 'rounded-full',
              )}
              style={{
                backgroundColor: accent,
                color: accentFg,
                boxShadow: isBrutalist ? '3px 3px 0px #09090B' : undefined,
              }}
            >
              <CalendarDays className="size-4" aria-hidden />
              Book live slot
            </Link>
          </div>
        </div>
      </section>

      {/* Page-Specific Rich Content */}
      {pageId === 'courts' ? (
        <div className="mx-auto max-w-6xl space-y-6 px-3.5 pt-6 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['Ground Size', data.proSpecs?.groundSize || 'Standard Pro Arena'],
              ['Turf Surface', data.proSpecs?.turfSurface || 'FIFA-Grade 50mm Artificial Grass'],
              ['Ceiling / Netting', data.proSpecs?.roofHeight || '35 ft Anti-Glare Floodlit Cage'],
            ].map(([label, val]) => (
              <div key={label} className={cn('border p-4', isBrutalist && 'border-2')} style={cardStyle}>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: accent, fontFamily: archetype.monoFont }}>
                  {label}
                </p>
                <p className="mt-1 text-base font-bold">{val}</p>
              </div>
            ))}
          </div>
          <div className="-mx-3.5 sm:-mx-6">
            <VenueCourtCards data={data} archetype={archetype} accent={accent} />
          </div>
          <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
              Included on site
            </p>
            <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-3" />
          </div>
        </div>
      ) : null}

      {pageId === 'pricing' ? (
        <div className="mx-auto max-w-6xl px-3.5 pt-8 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
            <div className="space-y-4">
              <div className={cn('border p-5 sm:p-6', isBrutalist && 'border-2')} style={cardStyle}>
                <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: archetype.border }}>
                  <h2 className="text-lg font-bold" style={{ fontFamily: archetype.headingFont }}>
                    Hourly Slot Rates
                  </h2>
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: accent, color: accentFg }}>
                    0% Booking Fee
                  </span>
                </div>
                <div className="mt-3 divide-y text-sm" style={{ borderColor: archetype.border }}>
                  <div className="flex items-center justify-between py-3.5">
                    <div>
                      <p className="font-bold">Weekday Standard</p>
                      <p className="text-xs" style={{ color: archetype.muted }}>Monday to Friday daytime &amp; early morning</p>
                    </div>
                    <span className="text-lg font-bold tabular-nums" style={{ color: accentInk }}>
                      ₹{weekdayRate} / hr
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3.5">
                    <div>
                      <p className="font-bold">Weekend &amp; Floodlight Prime</p>
                      <p className="text-xs" style={{ color: archetype.muted }}>Saturday, Sunday &amp; peak evening floodlights</p>
                    </div>
                    <span className="text-lg font-bold tabular-nums" style={{ color: accentInk }}>
                      ₹{weekendRate} / hr
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3.5">
                    <div>
                      <p className="font-bold">Cancellation &amp; Refund</p>
                      <p className="text-xs" style={{ color: archetype.muted }}>
                        Cancel up to {data.cancellationHours ?? 4} hours before start
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums">
                      {data.refundPercentage ?? 100}% refund
                    </span>
                  </div>
                </div>
              </div>

              {data.rainPolicy ? (
                <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                    Rain &amp; Weather Policy
                  </p>
                  <p className="mt-1.5 text-sm leading-6" style={{ color: archetype.muted }}>
                    {data.rainPolicy}
                  </p>
                </div>
              ) : null}
            </div>

            <SquadSplitCard
              mode="preview"
              venueName={data.name}
              venueUrl={data.venueUrl}
              totalPriceRupees={weekendRate}
              courtName={data.courts[0]?.name || 'Pitch 1'}
              slotTime="7:00 PM to 8:00 PM"
              className={archetype.mode === 'dark' ? 'border-white/15 bg-white/[0.04] text-white' : undefined}
            />
          </div>
        </div>
      ) : null}

      {pageId === 'gallery' ? (
        <div className="mx-auto max-w-6xl space-y-6 px-3.5 pt-8 sm:px-6">
          <VenueMediaShowcase
            data={data}
            archetype={archetype}
            accent={accent}
            defaultTab={data.panorama360Url ? 'tour360' : 'photos'}
            heightClass="min-h-[340px] sm:min-h-[460px]"
            showOverlayHeader={false}
          />

          {data.panorama360Url ? (
            <div className={cn('flex flex-wrap items-center justify-between gap-3 border p-4', isBrutalist && 'border-2')} style={cardStyle}>
              <div className="flex items-center gap-2.5">
                <Compass className="size-5 shrink-0" style={{ color: accent }} aria-hidden />
                <div>
                  <p className="text-sm font-bold">Interactive 360° Pitch View enabled</p>
                  <p className="text-xs" style={{ color: archetype.muted }}>
                    Drag on the viewer above to look around the turf surface, floodlights, and dugouts.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {allPhotos.length > 0 ? (
            <div>
              <h2 className="text-lg font-bold" style={{ fontFamily: archetype.headingFont }}>
                All venue photos ({allPhotos.length})
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {allPhotos.map((src, idx) => (
                  <div
                    key={src + idx}
                    className={cn('overflow-hidden border', isBrutalist && 'border-2')}
                    style={{ borderColor: isBrutalist ? '#09090B' : archetype.border, borderRadius: archetype.radius }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${data.name} photo ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {pageId === 'location' ? (
        <div className="mx-auto max-w-6xl space-y-6 px-3.5 pt-8 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
            <VenueMediaShowcase
              data={data}
              archetype={archetype}
              accent={accent}
              defaultTab="map"
              heightClass="min-h-[340px] sm:min-h-[440px]"
              showOverlayHeader={false}
            />

            <div className="space-y-4">
              <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                  Venue Address
                </p>
                <p className="mt-2 text-base font-bold">{data.name}</p>
                <p className="mt-1 text-xs leading-6" style={{ color: archetype.muted }}>
                  {[data.address, data.locality, data.city].filter(Boolean).join(', ')}
                </p>
                {data.parkingInstructions ? (
                  <p className="mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs" style={{ borderColor: archetype.border }}>
                    <Car className="mt-0.5 size-4 shrink-0" style={{ color: accent }} aria-hidden />
                    <span>{data.parkingInstructions}</span>
                  </p>
                ) : null}
                <div className="mt-4 flex flex-col gap-2">
                  {directionsHref ? (
                    <a
                      href={directionsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold"
                      style={{ backgroundColor: accent, color: accentFg }}
                    >
                      <Navigation className="size-4" aria-hidden />
                      Navigate to Turf (Google Maps)
                    </a>
                  ) : null}
                  {formattedPhone && tel ? (
                    <a
                      href={tel}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold"
                      style={{ borderColor: archetype.border }}
                    >
                      <Phone className="size-4" style={{ color: accent }} aria-hidden />
                      Call {formattedPhone}
                    </a>
                  ) : null}
                </div>
              </div>

              <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                  <Clock className="size-3.5" aria-hidden /> Operating Hours (IST)
                </p>
                <ul className="mt-3 space-y-2 text-xs">
                  {(data.operatingHours && data.operatingHours.length > 0
                    ? data.operatingHours
                    : WEEKDAYS.map((_, weekday) => ({
                        weekday,
                        openTime: data.openTime || '06:00',
                        closeTime: data.closeTime || '23:00',
                        isClosed: false,
                      }))
                  ).map((row) => (
                    <li key={row.weekday} className="flex items-center justify-between gap-2">
                      <span style={{ color: archetype.muted }}>{WEEKDAYS[row.weekday] || `Day ${row.weekday}`}</span>
                      <span className="font-bold tabular-nums">
                        {row.isClosed ? 'Closed' : `${row.openTime.slice(0, 5)} - ${row.closeTime.slice(0, 5)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pageId === 'about' || pageId === 'facilities' ? (
        <div className="mx-auto max-w-6xl space-y-6 px-3.5 pt-8 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className={cn('border p-6', isBrutalist && 'border-2')} style={cardStyle}>
              <div className="flex flex-wrap items-center gap-2">
                {data.isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold" style={{ backgroundColor: accent, color: accentFg }}>
                    <ShieldCheck className="size-3.5" aria-hidden /> Verified Venue
                  </span>
                ) : null}
                {BRAND_CONFIG.showPublicRatings && Number(data.rating || 0) > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold" style={{ borderColor: archetype.border }}>
                    <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                    {Number(data.rating).toFixed(1)} ({data.reviewCount || data.reviews.length} reviews)
                  </span>
                ) : null}
              </div>
              <h2 className="mt-4 text-2xl font-bold" style={{ fontFamily: archetype.headingFont }}>
                Welcome to {data.name}
              </h2>
              <p className="mt-3 text-sm leading-7" style={{ color: archetype.muted }}>
                {buildTemplateAutoAbout(data)}
              </p>
              <VenueQuickSpecStrip data={data} archetype={archetype} accent={accent} className="mt-5" />
            </div>

            <div className={cn('border p-6', isBrutalist && 'border-2')} style={cardStyle}>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                Sports Hosted
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.sports.map((sport) => (
                  <span
                    key={sport}
                    className="rounded-full border px-3 py-1.5 text-xs font-bold"
                    style={{ borderColor: archetype.border }}
                  >
                    {sportName(sport)}
                  </span>
                ))}
              </div>
              <p className="mt-5 text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                Quick Booking
              </p>
              <p className="mt-1.5 text-xs leading-5" style={{ color: archetype.muted }}>
                Book any open hour directly with 5-minute UPI slot holds and instant WhatsApp squad split invites.
              </p>
              <Link
                href={`${base || '/'}#slots`}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                Check live availability <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {pageId === 'contact' ? (
        <div className="mx-auto max-w-4xl px-3.5 pt-8 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={cn('border p-6', isBrutalist && 'border-2')} style={cardStyle}>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                Direct Desk
              </p>
              <div className="mt-4 space-y-3 text-sm">
                {formattedPhone && tel ? (
                  <a href={tel} className="flex min-h-11 items-center gap-2.5 font-bold hover:underline">
                    <Phone className="size-4 shrink-0" style={{ color: accent }} aria-hidden />
                    {formattedPhone}
                  </a>
                ) : null}
                {data.publicEmail ? (
                  <a href={`mailto:${data.publicEmail}`} className="flex min-h-11 items-center gap-2.5 font-semibold hover:underline">
                    <Mail className="size-4 shrink-0" style={{ color: accent }} aria-hidden />
                    {data.publicEmail}
                  </a>
                ) : null}
                <p className="flex items-start gap-2.5 text-xs leading-5" style={{ color: archetype.muted }}>
                  <MapPin className="mt-0.5 size-4 shrink-0" style={{ color: accent }} aria-hidden />
                  {[data.address, data.locality, data.city].filter(Boolean).join(', ')}
                </p>
              </div>
            </div>

            <div className={cn('border p-6', isBrutalist && 'border-2')} style={cardStyle}>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                Fast Actions
              </p>
              <div className="mt-4 flex flex-col gap-2.5">
                <Link
                  href={`${base || '/'}#slots`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold"
                  style={{ backgroundColor: accent, color: accentFg }}
                >
                  <CalendarDays className="size-4" aria-hidden /> Book a Slot Online
                </Link>
                {directionsHref ? (
                  <a
                    href={directionsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold"
                    style={{ borderColor: archetype.border }}
                  >
                    <Navigation className="size-4" style={{ color: accent }} aria-hidden /> Open in Google Maps
                  </a>
                ) : null}
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Hi! Checking live slots at ${data.name}: ${data.venueUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-xs font-bold text-white"
                >
                  <MessageCircle className="size-4" aria-hidden /> Share Venue on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pageId === 'offers' ? (
        <div className="mx-auto max-w-6xl px-3.5 pt-8 sm:px-6">
          {data.offers.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.offers.map((offer) => (
                <div key={offer.title} className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
                  {offer.badge ? (
                    <span className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: accent, color: accentFg }}>
                      {offer.badge}
                    </span>
                  ) : null}
                  <h2 className="mt-2.5 text-lg font-bold" style={{ fontFamily: archetype.headingFont }}>
                    {offer.title}
                  </h2>
                  {offer.description ? (
                    <p className="mt-1.5 text-xs leading-6" style={{ color: archetype.muted }}>
                      {offer.description}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className={cn('border p-6', isBrutalist && 'border-2')} style={cardStyle}>
              <p className="text-sm font-bold">Direct 0% commission rates active daily</p>
              <p className="mt-1 text-xs" style={{ color: archetype.muted }}>
                Book directly on our live slot calendar for standard venue rates starting at ₹{weekdayRate}/hr.
              </p>
            </div>
          )}
        </div>
      ) : null}

      {pageId === 'faq' ? (
        <div className="mx-auto max-w-4xl px-3.5 pt-8 sm:px-6">
          <div className={cn('divide-y border px-5', isBrutalist && 'border-2')} style={cardStyle}>
            {(data.faq.length > 0
              ? data.faq
              : [
                  {
                    question: 'How do slot holds and payments work?',
                    answer: 'Online UPI bookings hold your slot for 5 minutes at the database level while you finish payment, or choose Pay at Venue where offered.',
                  },
                  {
                    question: 'What is the cancellation policy?',
                    answer: `Cancellations are accepted up to ${data.cancellationHours ?? 4} hours before kick-off for a ${data.refundPercentage ?? 100}% refund.`,
                  },
                  {
                    question: 'What footwear is allowed on the turf?',
                    answer: 'Turf studs (TF) or flat non-marking sports shoes are recommended. Metal studs are not allowed.',
                  },
                ]
            ).map((item, idx) => (
              <details key={item.question} className="py-4" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold [&::-webkit-details-marker]:hidden">
                  {item.question}
                </summary>
                <p className="mt-2 text-xs leading-6" style={{ color: archetype.muted }}>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      ) : null}

      {pageId === 'terms' || pageId === 'privacy' ? (
        <div className="mx-auto max-w-4xl px-3.5 pt-8 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
              <h2 className="text-base font-bold" style={{ fontFamily: archetype.headingFont }}>
                {pageId === 'terms' ? '1. Booking & Ground Conduct' : '1. Booking Details Collected'}
              </h2>
              <p className="mt-2 text-xs leading-6" style={{ color: archetype.muted }}>
                {pageId === 'terms'
                  ? `${data.name} in ${[data.locality, data.city].filter(Boolean).join(', ')} operates all slot bookings on this website. Arrive 10 minutes before your slot start time.`
                  : `Your name, mobile number, and booking reference are used strictly so ${data.name} can confirm your court, verify check-in, and alert you about weather or schedule changes.`}
              </p>
            </div>
            <div className={cn('border p-5', isBrutalist && 'border-2')} style={cardStyle}>
              <h2 className="text-base font-bold" style={{ fontFamily: archetype.headingFont }}>
                {pageId === 'terms' ? '2. Cancellation & Refunds' : '2. Private Match Passes'}
              </h2>
              <p className="mt-2 text-xs leading-6" style={{ color: archetype.muted }}>
                {pageId === 'terms'
                  ? `Cancellations are accepted up to ${data.cancellationHours ?? 4} hours before the slot for a ${data.refundPercentage ?? 100}% refund.`
                  : 'Public calendars never show player phone numbers or emails. Match pass links use an unguessable token.'}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
