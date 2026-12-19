import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, MapPin, Navigation } from 'lucide-react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { canonicalVenueBase, getRequestHostContext } from '@/lib/host';
import { BookingPass, type BookingPassData } from '@/components/booking/BookingPass';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { buildFreeGoogleMapsEmbedUrl } from '@/lib/url-safety';
import { resolveMapsHref } from '@/lib/maps';
import { sportName } from '@/lib/domain';

export const dynamic = 'force-dynamic';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

interface ExtendedPassVenue {
  google_maps_embed_url?: string | null;
  lat?: number | null;
  lng?: number | null;
  cover_image?: string | null;
}

type FullBookingPassData = BookingPassData & {
  venue: BookingPassData['venue'] & ExtendedPassVenue;
};

function isBookingPass(data: unknown): data is FullBookingPassData {
  if (!data || typeof data !== 'object') return false;
  const record = data as Record<string, unknown>;
  return (
    typeof record.code === 'string' &&
    typeof record.starts_at === 'string' &&
    typeof record.ends_at === 'string' &&
    Boolean(record.venue) &&
    typeof record.venue === 'object'
  );
}

function formatPassIst(iso: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options }).format(date);
}

async function fetchBookingPass(token: string): Promise<FullBookingPassData | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  try {
    const supabase = await supabaseServerReadClient();
    const { data, error } = await supabase.rpc('public_booking_pass', {
      p_lookup_token: token,
    });
    if (!error && isBookingPass(data)) return { ...data, pass_token: token };
    return null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}): Promise<Metadata> {
  const { bookingId } = await params;
  const [pass, context] = await Promise.all([
    fetchBookingPass(bookingId),
    getRequestHostContext(),
  ]);

  const ogImageUrl = `${context.baseUrl}/pass/${encodeURIComponent(bookingId)}/opengraph-image`;

  if (!pass) {
    return {
      title: 'Match Pass | BookTurfly',
      robots: { index: false, follow: false },
    };
  }

  const dateText = formatPassIst(pass.starts_at, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const startText = formatPassIst(pass.starts_at, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const endText = formatPassIst(pass.ends_at, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const title = `Match Pass: ${pass.venue.name} (${dateText}, ${startText})`;
  const description = `${pass.court_name || 'Turf Pitch'} · ${startText} to ${endText} IST. Tap for live stadium pass, squad split & Google Maps directions.`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      siteName: pass.venue.name,
      title,
      description,
      url: `${context.baseUrl}/pass/${encodeURIComponent(bookingId)}`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: `Confirmed Match Pass for ${pass.venue.name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function LiveMatchPassPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  const [pass, context] = await Promise.all([
    fetchBookingPass(bookingId),
    getRequestHostContext(),
  ]);

  const appHost = context.isMainHost || !context.tenantSlug;
  const lookupHref = appHost ? '/booking/lookup' : `${context.appUrl}/booking/lookup`;
  const playersHref = appHost ? '/for-players' : `${context.appUrl}/for-players`;

  if (!pass) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <h1 className="font-display text-2xl font-bold text-foreground">Match pass not found</h1>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            This pass link may be incorrect, expired, or linked to a booking that no longer exists.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href={lookupHref}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Find your booking
            </Link>
            <Link
              href={playersHref}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground"
            >
              Back to BookTurfly
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const venueBaseUrl = pass.venue.slug
    ? canonicalVenueBase(context, pass.venue.slug)
    : context.appUrl;
  const passPublicUrl = `${venueBaseUrl}/pass/${encodeURIComponent(bookingId)}`;

  const dateText = formatPassIst(pass.starts_at, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const startText = formatPassIst(pass.starts_at, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const endText = formatPassIst(pass.ends_at, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const mapsHref = resolveMapsHref({
    google_maps_url: pass.venue.maps_url,
    lat: pass.venue.lat,
    lng: pass.venue.lng,
    name: pass.venue.name,
    address: pass.venue.address,
    city: pass.venue.city,
  });

  const mapEmbedUrl = buildFreeGoogleMapsEmbedUrl({
    embedUrl: pass.venue.google_maps_embed_url,
    lat: pass.venue.lat,
    lng: pass.venue.lng,
    query: [pass.venue.name, pass.venue.address, pass.venue.locality, pass.venue.city]
      .filter(Boolean)
      .join(', '),
  });

  return (
    <main className="min-h-screen bg-background px-3.5 py-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-10 print:bg-white print:px-0 print:py-0">
      <div className="mx-auto w-full max-w-md space-y-5 print:max-w-none">
        <div className="flex items-center justify-between print:hidden">
          <a
            href={venueBaseUrl}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> {pass.venue.name}
          </a>
          <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
            Live Match Pass
          </span>
        </div>

        <BookingPass pass={pass} venueUrl={venueBaseUrl} />

        <div className="print:hidden">
          <SquadSplitCard
            mode={pass.status === 'held' || pass.status === 'pending_payment' ? 'held' : 'confirmed'}
            venueName={pass.venue.name}
            venueUrl={venueBaseUrl}
            passUrl={passPublicUrl}
            bookingCode={pass.code}
            totalPriceRupees={Math.round((Number(pass.total_paise) || 0) / 100)}
            courtName={pass.court_name || 'Main Pitch'}
            sportLabel={pass.sport ? sportName(pass.sport) : undefined}
            statusLabel={pass.status === 'checked_in' ? 'Checked In' : 'Slot Confirmed'}
            formattedDate={dateText}
            slotTime={`${startText} - ${endText}`}
            googleMapsUrl={mapsHref}
          />
        </div>

        {mapEmbedUrl ? (
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm print:hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <MapPin className="size-4 text-primary" aria-hidden />
                Venue Location
              </p>
              {mapsHref ? (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-bold text-primary-foreground"
                >
                  <Navigation className="size-3.5" aria-hidden /> Navigate
                </a>
              ) : null}
            </div>
            <iframe
              src={mapEmbedUrl}
              title={`Directions map for ${pass.venue.name}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-56 w-full border-0"
            />
          </section>
        ) : null}
      </div>
    </main>
  );
}
