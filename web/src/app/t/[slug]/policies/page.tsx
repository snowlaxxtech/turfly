import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PublicFooter } from '@/components/common/Chrome';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { getRequestHostContext } from '@/lib/host';
import { venueCanonicalUrl } from '@/lib/seo';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site';
import { VenueSiteThemeScope } from '@/components/venue-site/VenueSiteThemeScope';
import { VenueSiteModeToggle } from '@/components/venue-site/VenueSiteModeToggle';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program) return { title: 'Policies', robots: { index: false, follow: false } };
  const context = await getRequestHostContext();
  const base = venueCanonicalUrl(context, slug);
  return {
    title: `Booking policies for ${program.venue.name}`,
    description: `Cancellation, refund, rain and payment policies for ${program.venue.name}.`,
    alternates: { canonical: context.isMainHost ? `${base}/policies` : `${context.baseUrl}/policies` },
    robots: program.preview ? { index: false, follow: false, nocache: true } : undefined,
    openGraph: { title: `Booking policies for ${program.venue.name}`, description: 'Cancellation, refund, rain and payment policies.' },
  };
}

export default async function VenuePoliciesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program) notFound();
  const context = await getRequestHostContext();
  const config = resolveSiteConfigFromBranding(program.branding, {
    about: program.venue.about,
    seoTitle: program.venue.seo_title,
    seoDescription: program.venue.seo_description,
  });
  const venue = program.venue;
  const preview = Boolean(program.preview);
  const home = context.isMainHost ? `/t/${slug}` : '/';
  const ownerRules = config.content.rules;

  return (
    <VenueSiteThemeScope config={config} scopeId={venue.id} className="flex min-h-screen flex-col">
      <header className="site-header sticky top-0 z-40 border-b border-border bg-background">
        <div className="container-wide flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-6">
            <Link href={home} className="font-display text-base font-bold text-foreground">
              {venue.name}
            </Link>
            <Link href={home} className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary sm:inline-flex">
              <ArrowLeft className="size-3.5" aria-hidden /> Back to venue
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <VenueSiteModeToggle />
            {preview ? (
              <span className="inline-flex h-11 items-center rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground">
                Preview only
              </span>
            ) : (
              <Link href={`${home}#book`} className={cn(buttonVariants({ variant: 'premium', size: 'sm' }), 'h-11')}>
                Book a slot
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="container-wide flex-1 py-12 sm:py-16">
        <div className="max-w-3xl">
          <p className="eyebrow text-primary">{preview ? 'Staff preview' : 'Booking policies'}</p>
          <h1 className="mt-3 break-words font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-foreground sm:text-5xl">
            {venue.name}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            These terms are shown before booking and recorded on every booking. The venue can change its future terms. A confirmed booking keeps the terms recorded when you booked.
          </p>
          {preview && (
            <p className="mt-4 border border-amber-600/35 bg-amber-500/[0.06] px-4 py-3 text-sm leading-6 text-foreground">
              This listing is not public. Booking opens after the venue is approved and its subscription is active.
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-x-12 sm:grid-cols-2">
          <section className="border-t border-border py-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">01</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-foreground">Cancellation and refunds</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Cancel up to {venue.cancellation_hours} hours before the start and get {venue.refund_percentage}% of the paid amount back. Pay-at-venue bookings are released without a refund transaction. Late cancellations and no-shows may not be refundable.
            </p>
          </section>

          <section className="border-t border-border py-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">02</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-foreground">Rain and weather</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              {venue.rain_policy || 'Contact the venue for weather rescheduling. Any move depends on open slots and venue approval.'}
            </p>
          </section>

          <section className="border-t border-border py-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">03</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-foreground">Payment</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Pay at the venue is available. Online payment appears only when the venue has connected a payment gateway. A redirect or an open checkout window does not confirm payment. Confirmation comes from a signed server event.
            </p>
          </section>

          <section className="border-t border-border py-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">04</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-foreground">Venue rules</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Arrive before your slot starts and leave on time. Follow safety instructions and wear suitable footwear. Contact the venue before booking for equipment, accessibility or group needs.
            </p>
            {ownerRules.length > 0 && (
              <ul className="mt-4 space-y-2">
                {ownerRules.map((rule) => (
                  <li key={rule} className="flex gap-2 text-sm leading-6 text-muted-foreground">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-primary" aria-hidden />
                    {rule}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-border pt-8">
          {preview ? (
            <span className={cn(buttonVariants({ variant: 'outline' }), 'pointer-events-none opacity-60')}>
              Booking disabled in preview
            </span>
          ) : (
            <Link href={`${home}#book`} className={cn(buttonVariants())}>Check open slots</Link>
          )}
          <Link href={home} className={cn(buttonVariants({ variant: 'outline' }))}>Back to venue</Link>
        </div>
      </main>
      <PublicFooter />
    </VenueSiteThemeScope>
  );
}
