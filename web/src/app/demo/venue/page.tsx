import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, MapPin, ShieldCheck, Star, UserRound } from 'lucide-react';
import { PublicFooter, TurflyLogo } from '@/components/common/Chrome';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { DEMO_VENUE } from '@/lib/demo-venue';

export const metadata: Metadata = {
  title: 'BookTurfly Testing Arena - sample venue preview',
  description: 'A sample venue page for layout review. Sample data only, no live bookings.',
  robots: { index: false, follow: false },
};

export default function DemoVenuePage() {
  const venue = DEMO_VENUE;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95">
        <div className="container-wide flex h-16 items-center justify-between gap-4">
          <TurflyLogo />
          <div className="flex items-center gap-3">
            <Link
              href="/explore"
              className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              All venues
            </Link>
            <ButtonLink href="/owner/register" size="sm">List your venue</ButtonLink>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="border-b border-amber-600/25 bg-amber-500/[0.07]">
          <div className="container-wide flex flex-wrap items-center gap-2 py-3 text-[11px] font-medium text-amber-800 dark:text-amber-300">
            <span className="border border-amber-600/30 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.15em]">
              Sample
            </span>
            This is a design preview with placeholder data. It is not a real venue and bookings are disabled.
          </div>
        </div>

        <section className="container-wide py-8 sm:py-12">
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <Image
                src="/demo/arena.svg"
                alt="Illustration of the BookTurfly Testing Arena football pitch"
                width={1600}
                height={1000}
                priority
                unoptimized
                className="aspect-[8/5] w-full object-cover"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{venue.city}</Badge>
                <Badge variant="outline">Sample venue</Badge>
              </div>

              <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-foreground sm:text-5xl">
                {venue.name}
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">{venue.tagline}</p>

              <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" aria-hidden />
                  {venue.locality}, {venue.city}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Star className="size-3.5 text-muted-foreground" aria-hidden />
                  No reviews yet
                </span>
              </p>

              <div className="mt-7 border-t border-border pt-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Starting price</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums tracking-[-0.04em] text-foreground">
                  Rs. 500 <span className="text-sm font-medium text-muted-foreground">/ hour</span>
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <ButtonLink href="/demo-website">Open interactive customizer &amp; booking demo <ArrowRight /></ButtonLink>
                <ButtonLink href="/owner/register" variant="outline">List your venue</ButtonLink>
              </div>

              <div className="mt-6 border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                    <UserRound className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{venue.owner.role}</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">{venue.owner.name}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{venue.owner.note}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-card/50">
          <div className="container-wide grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [MapPin, 'Location', `${venue.locality}, ${venue.city}`],
              [Clock, 'Hours', '06:00 - 23:00 weekdays'],
              [CalendarDays, 'Courts', `${venue.courts.length} playing areas`],
              [ShieldCheck, 'Booking', 'Preview only'],
            ].map(([Icon, label, value]) => {
              const IconComponent = Icon as typeof MapPin;
              return (
                <div key={String(label)} className="border-t border-border pt-4 first:border-t-0 first:pt-0 sm:first:border-t sm:first:pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 lg:first:border-l-0 lg:first:pl-0">
                  <IconComponent className="size-4 text-primary" aria-hidden />
                  <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{String(label)}</p>
                  <p className="mt-1 text-sm font-medium text-foreground">{String(value)}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="container-wide py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div>
              <p className="eyebrow text-primary">About the venue</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-foreground">A clear view of the space.</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">{venue.about}</p>

              <div className="mt-8 overflow-hidden border border-border bg-card">
                <div className="border-b border-border px-5 py-4">
                  <h3 className="text-sm font-semibold text-foreground">Courts and prices</h3>
                </div>
                <div className="divide-y divide-border">
                  {venue.courts.map((court) => (
                    <div key={court.name} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{court.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{court.sport} / {court.surface}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">Sample availability</p>
                      <p className="text-sm font-semibold tabular-nums text-foreground">{court.price}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <p className="eyebrow text-primary">Facilities</p>
                <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                  {venue.amenities.map((amenity) => (
                    <div key={amenity} className="flex items-center gap-2 border-t border-border py-2.5">
                      <Check className="size-3.5 text-primary" aria-hidden />
                      <span className="text-xs font-medium text-foreground">{amenity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <aside className="space-y-6">
              <div className="border border-border bg-card p-5">
                <p className="eyebrow text-muted-foreground">Opening hours</p>
                <div className="mt-4 space-y-3">
                  {venue.hours.map(([day, time]) => (
                    <div key={day} className="flex items-center justify-between gap-4 text-xs">
                      <span className="text-muted-foreground">{day}</span>
                      <span className="font-medium tabular-nums text-foreground">{time}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-border bg-card p-5">
                <p className="eyebrow text-muted-foreground">Policies</p>
                <div className="mt-4 space-y-4">
                  {venue.policies.map(([title, detail]) => (
                    <div key={title}>
                      <p className="text-xs font-semibold text-foreground">{title}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">{detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#0f5c3a] p-5 text-[#f5f3ec]">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#d7f23a]">Owner tools</p>
                <p className="mt-2 text-sm leading-6 text-white/70">
                  The real owner console includes a shared calendar, booking controls, pricing rules and daily closing.
                </p>
                <ButtonLink href="/owner/register" variant="secondary" className="mt-4 w-full">
                  Open an owner account <ArrowRight />
                </ButtonLink>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
