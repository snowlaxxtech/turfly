/**
 * PROVISIONAL DEFAULT SECTIONS - phase2/render.
 *
 * `phase2/sections` owns `src/components/venue-site/sections/**` and should
 * replace this registry once merged:
 *
 *   import { VENUE_SECTION_REGISTRY } from '@/components/venue-site/sections';
 *
 * The renderer accepts any registry that satisfies `VenueSectionRegistry`, so
 * the merge is a single import swap in `VenueSiteRenderer.tsx` and in the owner
 * preview route. These defaults deliberately use the existing booking widget,
 * gallery, theme scope and honest empty states; they do not invent reviews,
 * ratings, prices or availability.
 */

import type { ComponentType } from 'react';
import Link from 'next/link';
import {
  MapPin, Star, MessageCircle, Clock, Phone, CalendarDays, ShieldCheck, Check,
  Sun, Car, Shirt, Droplets, Sparkles, Armchair, Award, HeartPulse, ExternalLink, ArrowUpRight, CloudRain,
} from 'lucide-react';
import BookingWidget from '@/components/venue/BookingWidgetLoader';
import { VenueGallery } from '@/components/venue/VenueGallery';
import { FavoriteButton } from '@/components/account/AccountForms';
import { buttonVariants } from '@/components/ui/Button';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn, titleCase } from '@/lib/utils';
import type { VenueWithProgram } from '@/lib/supabase/queries';
import type { VenueBrandingConfig, VenueSectionKey } from '@/lib/venue-theme';
import type { VenueSiteConfig } from '@/lib/venue-site/contracts';

export interface VenueSiteBookingUser {
  full_name: string;
  email: string;
  phone: string;
}

export interface VenueSectionRenderContext {
  config: VenueSiteConfig;
  program: VenueWithProgram;
  brand: VenueBrandingConfig;
  preview: boolean;
  user: VenueSiteBookingUser | null;
  /** `null` means the route did not resolve favourite state (preview). */
  favorite: { saved: boolean } | null;
  onlineEnabled: boolean;
  mapsUrl: string | null;
  policiesHref: string;
  whatsappHref: string;
}

export type VenueSectionComponent = ComponentType<VenueSectionRenderContext>;
export type VenueSectionRegistry = Partial<Record<VenueSectionKey, VenueSectionComponent>>;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const AMENITY_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  floodlights: Sun,
  parking: Car,
  changing_room: Shirt,
  drinking_water: Droplets,
  washroom: Sparkles,
  seating: Armchair,
  bibs_balls: Award,
  first_aid: HeartPulse,
};

export function VenueSiteHero({ program, brand, preview, mapsUrl, favorite }: VenueSectionRenderContext) {
  const venue = program.venue;

  return (
    <section className="container-wide pt-8 sm:pt-12" aria-labelledby="venue-site-title">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 text-primary" aria-hidden /> {venue.locality}, {venue.city}
            </span>
            {venue.verified && (
              <span className="inline-flex items-center gap-1.5 text-primary">
                <ShieldCheck className="size-3.5" aria-hidden /> Verified venue
              </span>
            )}
            <span>{(venue.sports || []).slice(0, 3).map(titleCase).join(' / ')}</span>
          </div>

          <h1
            id="venue-site-title"
            className="mt-4 flex items-center gap-3 break-words text-4xl font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-5xl lg:text-6xl"
          >
            {brand.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt="" className="size-12 rounded-md object-cover sm:size-14" />
            )}
            {venue.name}
          </h1>

          {venue.tagline && (
            <p className="mt-4 max-w-2xl font-serif text-xl italic leading-snug text-muted-foreground sm:text-2xl">
              {venue.tagline}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Star
                className={cn('size-3.5', venue.review_count > 0 ? 'fill-lime-400 text-lime-400' : 'text-muted-foreground/50')}
                aria-hidden
              />
              {venue.review_count > 0 ? (
                <>
                  <span className="font-semibold text-foreground">{Number(venue.rating).toFixed(1)}</span>
                  <span>from {venue.review_count} {venue.review_count === 1 ? 'review' : 'reviews'}</span>
                </>
              ) : (
                <span>No reviews yet</span>
              )}
            </span>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary hover:underline"
              >
                Directions <ExternalLink className="size-3" aria-hidden />
              </a>
            )}
            {!preview && favorite && (
              <FavoriteButton venueId={program.venue.id} saved={favorite.saved} />
            )}
          </div>
        </div>

        <div className="border-t border-border pt-5 lg:border-t-0 lg:pt-0 lg:text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Slots from</p>
          <p className="mt-1 font-display text-4xl font-semibold tabular-nums tracking-[-0.035em] text-foreground sm:text-5xl">
            {formatPaiseToRupees(venue.starting_price_paise)}
            <span className="ml-2 align-middle text-xs font-semibold tracking-normal text-muted-foreground">per hour</span>
          </p>
        </div>
      </div>

      {preview && (
        <div className="mt-7 flex flex-col gap-2 border border-amber-600/35 bg-amber-500/[0.06] px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-800 dark:text-amber-300">Staff preview</p>
            <p className="mt-1 max-w-2xl leading-6 text-foreground">
              This listing is not public. Booking opens after the venue is approved and its subscription is active.
            </p>
          </div>
          <a
            href="#contact"
            className="inline-flex min-h-11 shrink-0 items-center text-xs font-semibold text-amber-800 underline underline-offset-4 dark:text-amber-300"
          >
            Contact the venue
          </a>
        </div>
      )}
    </section>
  );
}

export function VenueSiteHighlights({ program }: VenueSectionRenderContext) {
  const venue = program.venue;
  const activeAmenities = (venue.amenities || []).filter((amenity) => amenity.available);

  return (
    <section className="container-wide mt-8" aria-label="Venue highlights">
      <dl className="grid grid-cols-2 gap-px overflow-hidden border border-border bg-border sm:grid-cols-4">
        <div className="bg-background p-4">
          <dt className="eyebrow text-muted-foreground">Sports</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">
            {(venue.sports || []).slice(0, 3).map(titleCase).join(', ') || 'Ask the venue'}
          </dd>
        </div>
        <div className="bg-background p-4">
          <dt className="eyebrow text-muted-foreground">Courts</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">{program.courts.length} active</dd>
        </div>
        <div className="bg-background p-4">
          <dt className="eyebrow text-muted-foreground">Facilities</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">
            {activeAmenities.length > 0 ? `${activeAmenities.length} listed` : 'Ask the venue'}
          </dd>
        </div>
        <div className="bg-background p-4">
          <dt className="eyebrow text-muted-foreground">Cancellation</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">
            Up to {venue.cancellation_hours} hours before
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function VenueSiteGallery({ program, brand }: VenueSectionRenderContext) {
  const heroImage = brand.heroImage || program.venue.cover_image;
  const galleryImages = brand.gallery.length > 0 ? brand.gallery : program.venue.gallery_images || [];

  return (
    <section className="container-wide mt-8" aria-label="Photo gallery">
      <VenueGallery name={program.venue.name} cover={heroImage} images={galleryImages} />
    </section>
  );
}

export function VenueSiteAbout({ program }: VenueSectionRenderContext) {
  const venue = program.venue;
  const amenityItems = (venue.amenities || []).filter((amenity) => amenity.available);

  return (
    <section className="container-wide mt-10" aria-labelledby="venue-site-about">
      <h2 id="venue-site-about" className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
        About this venue
      </h2>
      <p className="mt-3 max-w-2xl whitespace-pre-line text-base leading-7 text-muted-foreground">
        {venue.about || 'This venue has not added a description yet.'}
      </p>
      {amenityItems.length > 0 && (
        <div className="mt-7 border-t border-border pt-5">
          <h3 className="eyebrow text-muted-foreground">Facilities</h3>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            {amenityItems.map((amenity) => {
              const Icon = AMENITY_ICONS[amenity.key] || Check;
              return (
                <li key={amenity.key} className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                  {amenity.label}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function VenueSiteCourts({ program }: VenueSectionRenderContext) {
  return (
    <section className="container-wide mt-10" aria-labelledby="venue-site-courts">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="venue-site-courts" className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
          Courts
        </h2>
        <span className="text-xs font-medium text-muted-foreground">{program.courts.length} active</span>
      </div>
      <div className="mt-3 border-t border-border">
        {program.courts.length === 0 ? (
          <p className="border-b border-border py-5 text-sm text-muted-foreground">
            Court details are being added. Contact the venue for availability.
          </p>
        ) : (
          program.courts.map((court) => (
            <div
              key={court.id}
              className="grid gap-1.5 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6"
            >
              <div>
                <h3 className="font-display text-lg font-semibold text-foreground">{court.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{court.supported_sports.map(titleCase).join(', ')}</p>
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Clock className="size-3.5 text-primary" aria-hidden /> {court.default_duration_minutes} minute sessions
              </p>
            </div>
          ))
        )}
      </div>

      <h2 className="mt-10 font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">Opening hours</h2>
      <ul className="mt-3 divide-y divide-border border-y border-border">
        {program.hours.length === 0 ? (
          <li className="py-3 text-sm text-muted-foreground">Contact the venue for opening hours.</li>
        ) : (
          program.hours.map((hour) => (
            <li key={hour.weekday} className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm">
              <span className="font-semibold text-foreground">{DAY_NAMES[hour.weekday]}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {hour.is_closed ? 'Closed' : `${hour.open_time?.slice(0, 5)} to ${hour.close_time?.slice(0, 5)}`}
              </span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}

export function VenueSiteAvailability({
  program,
  preview,
  user,
  onlineEnabled,
}: VenueSectionRenderContext) {
  if (preview) {
    return (
      <section id="book" className="container-wide mt-8" aria-label="Booking preview">
        <div className="mx-auto max-w-4xl border border-amber-600/35 bg-amber-500/[0.06] p-5">
          <p className="eyebrow text-amber-800 dark:text-amber-300">Preview only</p>
          <p className="mt-2 text-sm leading-6 text-foreground">
            Booking is disabled in this preview. It opens after approval and an active subscription.
          </p>
          <a href="#contact" className={cn(buttonVariants({ variant: 'outline' }), 'mt-4')}>
            Contact the venue
          </a>
        </div>
      </section>
    );
  }

  if (program.courts.length === 0) {
    return (
      <section id="book" className="container-wide mt-8" aria-label="Book a slot">
        <div className="mx-auto max-w-4xl border border-border bg-card p-5">
          <p className="font-display text-lg font-semibold text-foreground">Booking is not open yet</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            This venue has not added an active court. Contact the venue before travelling.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="book" className="container-wide mt-8" aria-label="Book a slot">
      <div className="mx-auto max-w-4xl">
        <BookingWidget
          slug={program.venue.slug}
          venueName={program.venue.name}
          onlineEnabled={onlineEnabled}
          courts={program.courts.map((court) => ({
            id: court.id,
            name: court.name,
            supported_sports: court.supported_sports,
            default_duration_minutes: court.default_duration_minutes,
          }))}
          cancellationHours={program.venue.cancellation_hours}
          refundPercentage={program.venue.refund_percentage}
          user={user}
        />
      </div>
    </section>
  );
}

export function VenueSiteReviews({ program }: VenueSectionRenderContext) {
  return (
    <section className="container-wide mt-10" aria-labelledby="venue-site-reviews">
      <h2 id="venue-site-reviews" className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
        Reviews
      </h2>
      {program.reviews.length === 0 ? (
        <div className="mt-3 border-y border-dashed border-border py-12 text-center">
          <Star className="mx-auto size-6 text-muted-foreground/50" aria-hidden />
          <p className="mt-3 font-display text-lg font-semibold text-foreground">No reviews yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Reviews open after a completed booking.</p>
        </div>
      ) : (
        <div className="mt-3 border-t border-border">
          {program.reviews.map((review) => (
            <article key={review.id} className="border-b border-border py-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {review.customer_name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{review.customer_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(review.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                </div>
                <span className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5`}>
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      className={
                        index < review.rating
                          ? 'size-3.5 fill-primary text-primary'
                          : 'size-3.5 text-muted-foreground/30'
                      }
                      aria-hidden
                    />
                  ))}
                </span>
              </div>
              {review.comment && (
                <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">{review.comment}</p>
              )}
              {review.owner_reply && (
                <div className="mt-4 border-l-2 border-primary/40 pl-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Reply from the venue</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{review.owner_reply}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function VenueSiteLocation({ program, mapsUrl }: VenueSectionRenderContext) {
  const venue = program.venue;

  return (
    <section className="container-wide mt-10" aria-labelledby="venue-site-location">
      <h2 id="venue-site-location" className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
        Find us
      </h2>
      <div className="mt-3 grid gap-6 border-t border-border pt-5 sm:grid-cols-2">
        <div>
          <h3 className="eyebrow text-muted-foreground">Address</h3>
          <p className="mt-2 text-sm leading-6 text-foreground">{venue.address}</p>
          <p className="text-sm leading-6 text-muted-foreground">{venue.locality}, {venue.city}, {venue.state}</p>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Get directions <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
        <div>
          <h3 className="eyebrow text-muted-foreground">Booking terms</h3>
          <p className="mt-2 text-sm leading-6 text-foreground">
            Cancel up to {venue.cancellation_hours} hours before the start and get {venue.refund_percentage}% back.
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Pay at the venue by cash or UPI. Online payment appears only when the venue connects a gateway.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 border-t border-border pt-5 sm:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
            <CloudRain className="size-4 text-primary" aria-hidden /> Rain and weather
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
            {venue.rain_policy || 'Contact the venue for weather rescheduling. Any move depends on open slots and venue approval.'}
          </p>
        </div>
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
            <CalendarDays className="size-4 text-primary" aria-hidden /> Cancellation and refunds
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
            Cancel up to {venue.cancellation_hours} hours before the slot and get {venue.refund_percentage}% of the
            paid amount back. Pay-at-venue bookings are released without a refund transaction.
          </p>
        </div>
      </div>
    </section>
  );
}

export function VenueSiteContact({ program, mapsUrl, whatsappHref }: VenueSectionRenderContext) {
  const venue = program.venue;

  return (
    <section id="contact" className="container-wide mt-10" aria-labelledby="venue-site-contact">
      <div className="border-t border-border pt-5">
        <h2 id="venue-site-contact" className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
          Contact the venue
        </h2>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          <div>
            {venue.public_phone && (
              <a
                href={`tel:${venue.public_phone.replace(/\s/g, '')}`}
                className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <Phone className="size-4 text-primary" aria-hidden /> {venue.public_phone}
              </a>
            )}
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <MapPin className="size-4 text-primary" aria-hidden /> Get directions
              </a>
            )}
            <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{venue.address}</p>
          </div>
          <div className="sm:text-right">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'outline' }), 'w-full sm:w-auto')}
            >
              <MessageCircle className="size-4" aria-hidden /> Ask on WhatsApp
            </a>
            <Link
              href="/contact"
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline sm:justify-end"
            >
              BookTurfly support <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export const DEFAULT_VENUE_SECTION_REGISTRY: VenueSectionRegistry = {
  hero: VenueSiteHero,
  highlights: VenueSiteHighlights,
  gallery: VenueSiteGallery,
  about: VenueSiteAbout,
  courts: VenueSiteCourts,
  availability: VenueSiteAvailability,
  reviews: VenueSiteReviews,
  location: VenueSiteLocation,
  contact: VenueSiteContact,
};
