import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import Link from 'next/link';
import { ArrowRight, CalendarCheck2, MapPin } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { VenuesDirectoryMapSection } from '@/components/marketplace/VenuesDirectoryMapSection';
import { supabaseServerClient } from '@/lib/supabase/clients';
import { resolveAppUrl } from '@/lib/app-url';
import { breadcrumbJsonLd, SITE_NAME } from '@/lib/seo';

export const revalidate = 120;

const TITLE = 'Live Sports Turfs & Box Cricket Directory';
const DESCRIPTION =
  'Browse verified Indian box cricket, 5v5/7v7 football, and pickleball turfs powered by BookTurfly. Book slots directly with instant UPI.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/venues' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    url: '/venues',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'BookTurfly Published Turfs' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

interface PublicVenueCard {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  locality: string | null;
  sports: string[] | null;
  starting_price_paise: number | null;
  cover_image: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
}

const getCachedPublicVenueCards = unstable_cache(
  async (): Promise<PublicVenueCard[]> => {
    const supabase = supabaseServerClient();
    const { data } = await supabase
      .from('public_venues')
      .select('id, slug, name, city, locality, sports, starting_price_paise, cover_image, lat, lng, rating')
      .order('city', { ascending: true })
      .order('name', { ascending: true })
      .limit(500);
    return (data as PublicVenueCard[] | null) || [];
  },
  ['venues-directory-cards'],
  { revalidate: 120, tags: ['public-venues'] }
);

export default async function VenuesDirectoryPage() {
  const venues = await getCachedPublicVenueCards().catch(() => []);
  const byCity = new Map<string, PublicVenueCard[]>();
  for (const v of venues) {
    const cityKey = (v.city || 'India').trim();
    const list = byCity.get(cityKey) || [];
    list.push(v);
    byCity.set(cityKey, list);
  }
  const cityEntries = Array.from(byCity.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  const appUrl = resolveAppUrl();
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Published Sports Turfs on BookTurfly',
    numberOfItems: venues.length,
    itemListElement: venues.map((v, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: v.name,
      url: `${appUrl}/t/${v.slug}`,
    })),
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/venues')).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemListJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar />

      <main id="main-content" className="flex-1 py-10 sm:py-16">
        <div className="container-wide space-y-10">
          <header className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Live Direct-Booking Directory
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl">
              Published turfs powered by BookTurfly
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              Every venue below runs its own zero-commission direct booking website with live court availability and instant UPI or Pay at Venue confirmation.
            </p>
          </header>

          {cityEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="text-sm font-semibold text-foreground">New partner turfs are onboarding now.</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Own a turf? Launch your direct booking website in 2-3 hours.
              </p>
              <Link
                href="/owner/signup"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground"
              >
                List your turf <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <div className="space-y-10">
              <VenuesDirectoryMapSection
                venues={venues.map((v) => ({
                  id: v.id,
                  slug: v.slug,
                  name: v.name,
                  locality: v.locality || '',
                  city: v.city || '',
                  rating: Number(v.rating) || 0,
                  starting_price_paise: Number(v.starting_price_paise) || 0,
                  lat: v.lat,
                  lng: v.lng,
                }))}
              />
              {cityEntries.map(([city, list]) => (
                <section key={city} aria-labelledby={`city-${city.toLowerCase().replace(/\s+/g, '-')}`}>
                  <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-border pb-2">
                    <h2
                      id={`city-${city.toLowerCase().replace(/\s+/g, '-')}`}
                      className="font-display text-xl font-bold text-foreground sm:text-2xl"
                    >
                      {city}
                    </h2>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {list.length} {list.length === 1 ? 'turf' : 'turfs'}
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((venue) => {
                      const startInr = Math.max(0, Math.round((venue.starting_price_paise || 0) / 100));
                      const where = [venue.locality, venue.city].filter(Boolean).join(', ');
                      return (
                        <article
                          key={venue.id}
                          className="flex flex-col rounded-2xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-lg font-bold text-foreground">
                                <Link href={`/t/${venue.slug}`} className="hover:text-primary">
                                  {venue.name}
                                </Link>
                              </h3>
                              {where ? (
                                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                                  <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
                                  <span className="truncate">{where}</span>
                                </p>
                              ) : null}
                            </div>
                            {startInr > 0 ? (
                              <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold tabular-nums text-primary">
                                ₹{startInr}/hr
                              </span>
                            ) : null}
                          </div>

                          {Array.isArray(venue.sports) && venue.sports.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {venue.sports.slice(0, 4).map((sport) => (
                                <span
                                  key={sport}
                                  className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground"
                                >
                                  {sport.replace(/-/g, ' ')}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                            <Link
                              href={`/t/${venue.slug}`}
                              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground hover:border-primary/40 hover:text-primary"
                            >
                              View Turf
                            </Link>
                            <Link
                              href={`/t/${venue.slug}/book`}
                              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                            >
                              <CalendarCheck2 className="size-3.5" aria-hidden /> Book Slot
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="venues-guide-heading">
            <h2 id="venues-guide-heading" className="font-display text-xl font-bold text-foreground sm:text-2xl">
              How direct turf booking works on BookTurfly
            </h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-foreground">1. Pick your local arena</h3>
                <p className="text-xs leading-6 text-muted-foreground">
                  Open any venue site to view live court schedules, floodlight photos, surface specs, and Google Maps directions. No commission fees are added on top of the court rate.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-foreground">2. Lock slots for 5 minutes</h3>
                <p className="text-xs leading-6 text-muted-foreground">
                  Every online checkout holds your chosen court hour exclusively for 5 minutes while your captain finishes UPI advance payment or confirms a Pay-at-Venue booking.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-foreground">3. Share match pass on WhatsApp</h3>
                <p className="text-xs leading-6 text-muted-foreground">
                  Each confirmed booking creates a live match pass with per-player cost split and directions. Already have a booking code? Use our lookup page to view it anytime.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-border pt-5">
              <Link
                href="/turf-booking-software"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground hover:border-primary/45 hover:text-primary"
              >
                Explore 24 Indian turf cities
              </Link>
              <Link
                href="/box-cricket-booking-software"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground hover:border-primary/45 hover:text-primary"
              >
                Box cricket booking software
              </Link>
              <Link
                href="/tools/squad-cost-splitter"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground hover:border-primary/45 hover:text-primary"
              >
                Squad cost splitter tool
              </Link>
              <Link
                href="/tools/tournament-bracket"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground hover:border-primary/45 hover:text-primary"
              >
                Tournament bracket generator
              </Link>
              <Link
                href="/booking/lookup"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground hover:border-primary/45 hover:text-primary"
              >
                Find my booking pass
              </Link>
            </div>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
