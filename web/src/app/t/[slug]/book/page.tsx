import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin, Star } from 'lucide-react';
import { getGuardContext } from '@/lib/auth/guards';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { getRequestHostContext } from '@/lib/host';
import { venueCanonicalUrl } from '@/lib/seo';
import { paymentProvider } from '@/lib/payments/adapter';
import BookingWidget from '@/components/venue/BookingWidget';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [program, context] = await Promise.all([
    getPublicVenueBySlug(slug).catch(() => null),
    getRequestHostContext(),
  ]);
  const parentCanonical = venueCanonicalUrl(context, slug);
  return {
    title: program ? `Book a slot at ${program.venue.name}` : 'Book your slot',
    alternates: { canonical: parentCanonical },
    robots: { index: false, follow: true },
  };
}

export default async function VenueBookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await getRequestHostContext();
  const backHref = context.isMainHost ? `/t/${slug}` : '/';

  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program) notFound();

  const ctx = await getGuardContext();
  const onlineEnabled = paymentProvider()
    .enabledMethods()
    .some((method) => method !== 'pay_at_venue');
  const venue = program.venue;
  const where = [venue.locality, venue.city].filter(Boolean).join(', ');
  const rating = Number(venue.rating || 0);
  const reviewCount = Number(venue.review_count || 0);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-4 shrink-0" aria-hidden />
            <span className="truncate max-w-[200px] sm:max-w-xs">{venue.name}</span>
          </Link>
          <span className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Direct booking
          </span>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-5 sm:py-8">
          <div className="mb-5 flex items-center gap-3.5 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
            {venue.cover_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={venue.cover_image}
                alt={venue.name}
                className="size-16 shrink-0 rounded-xl object-cover sm:size-20"
              />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-primary/10 font-display text-lg font-bold text-primary sm:size-20">
                {venue.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                {venue.name}
              </h1>
              {where && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{where}</span>
                </p>
              )}
              {rating > 0 && (
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-foreground">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  <span>{rating.toFixed(1)}</span>
                  {reviewCount > 0 && (
                    <span className="font-normal text-muted-foreground">({reviewCount} reviews)</span>
                  )}
                </p>
              )}
            </div>
          </div>

          <BookingWidget
            slug={venue.slug}
            venueName={venue.name}
            onlineEnabled={onlineEnabled}
            courts={program.courts.map((court) => ({
              id: court.id,
              name: court.name,
              supported_sports: court.supported_sports,
              default_duration_minutes: court.default_duration_minutes,
            }))}
            cancellationHours={venue.cancellation_hours}
            refundPercentage={venue.refund_percentage}
            user={ctx.user}
            startingPricePaise={venue.starting_price_paise}
            standalone
          />
        </div>
      </main>
    </div>
  );
}
