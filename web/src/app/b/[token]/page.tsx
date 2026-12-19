import Link from 'next/link';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { canonicalVenueBase, getRequestHostContext } from '@/lib/host';
import { BookingPass, type BookingPassData } from '@/components/booking/BookingPass';

export const metadata = { robots: { index: false, follow: false }, title: 'Booking pass' };
export const dynamic = 'force-dynamic';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

function isBookingPass(data: unknown): data is BookingPassData {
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

export default async function BookingPassPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const context = await getRequestHostContext();
  const appHost = context.isMainHost || !context.tenantSlug;

  const lookupHref = appHost ? '/booking/lookup' : `${context.appUrl}/booking/lookup`;
  const playersHref = appHost ? '/for-players' : `${context.appUrl}/for-players`;

  let pass: BookingPassData | null = null;
  if (TOKEN_PATTERN.test(token)) {
    try {
      const supabase = await supabaseServerReadClient();
      const { data, error } = await supabase.rpc('public_booking_pass', { p_lookup_token: token });
      if (!error && isBookingPass(data)) pass = { ...data, pass_token: token };
    } catch {
      pass = null;
    }
  }

  if (!pass) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <h1 className="font-display text-2xl font-bold text-foreground">Pass not found</h1>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            This link may be incorrect, expired, or linked to a booking that no longer exists. Check the link from your
            confirmation, or look the booking up again.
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

  const venueUrl = pass.venue.slug
    ? appHost
      ? `${context.appUrl}/t/${pass.venue.slug}`
      : canonicalVenueBase(context, pass.venue.slug)
    : '';

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:py-10 print:bg-white print:px-0 print:py-0">
      <BookingPass pass={pass} venueUrl={venueUrl} />
    </main>
  );
}
