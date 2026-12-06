'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { sportName } from '@/lib/domain';
import { formatIndianPhone, phoneHref } from '@/components/venue-site/section-props';
import type { VenueArchetypeDefinition, VenueArchetypeId } from '@/lib/venue-templates/archetypes';
import { contrastTextForHex } from '@/lib/venue-templates/archetypes';
import { cn } from '@/lib/utils';

export interface VenueTemplateNavPage {
  id: string;
  label: string;
  href: string;
}

export interface VenueTemplateOffer {
  title: string;
  description?: string | null;
  badge?: string | null;
}

export interface VenueTemplateReview {
  id: string;
  customerName: string;
  rating: number;
  comment?: string | null;
}

export interface VenueTemplateFaq {
  question: string;
  answer: string;
}

export interface VenueTemplateData {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  locality: string;
  city: string;
  address?: string | null;
  googleMapsUrl?: string | null;
  publicPhone?: string | null;
  logoUrl?: string | null;
  coverImage?: string | null;
  galleryImages: string[];
  sports: string[];
  facilities: string[];
  startingPriceRupees: number;
  weekendPriceRupees?: number;
  courts: { id: string; name: string; sports: string[]; durationMinutes: number }[];
  openTime?: string;
  closeTime?: string;
  isVerified: boolean;
  offers: VenueTemplateOffer[];
  reviews: VenueTemplateReview[];
  faq: VenueTemplateFaq[];
  proSpecs?: {
    groundSize?: string;
    roofHeight?: string;
    turfSurface?: string;
  };
  preview?: boolean;
  templateId: VenueArchetypeId;
  accentColor?: string | null;
  venueUrl: string;
  baseHref?: string;
  navPages?: VenueTemplateNavPage[];
  bookingSlot?: React.ReactNode;
}

const ARCHETYPE_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..600&family=Fraunces:ital,opsz,wght@0,9..144,500..700;1,9..144,400..600&family=Inter:wght@400..700&family=JetBrains+Mono:wght@500..700&family=Oswald:wght@500..700&family=Outfit:wght@600..800&family=Plus+Jakarta+Sans:wght@500..800&family=Space+Grotesk:wght@500..700&display=swap';

export function buildDefaultTemplateNavPages(baseHref = ''): VenueTemplateNavPage[] {
  const base = baseHref.replace(/\/+$/, '');
  return [
    { id: 'slots', label: 'Slots', href: `${base}#slots` },
    { id: 'pricing', label: 'Rates', href: `${base}#pricing` },
    { id: 'contact', label: 'Location', href: `${base}#contact` },
  ];
}

export function buildTemplateAutoAbout(data: VenueTemplateData): string {
  const existing = data.description?.trim();
  if (existing) return existing;
  const area = [data.locality, data.city].filter(Boolean).join(', ');
  const sports = data.sports.slice(0, 4).map((s) => sportName(s)).join(', ');
  const facilities = data.facilities.slice(0, 4).join(', ');
  const parts: string[] = [];
  if (sports && area) {
    parts.push(`${data.name} is a dedicated ${sports} venue in ${area} with instant online slot booking.`);
  } else if (area) {
    parts.push(`${data.name} is a local sports turf in ${area} open for daily matches and regular groups.`);
  } else {
    parts.push(`${data.name} offers live slot booking for local sports teams and regular players.`);
  }
  if (facilities) {
    parts.push(`Facilities on site include ${facilities}.`);
  }
  return parts.join(' ');
}

export function VenueSubdomainHeader({
  data,
  archetype,
  accent,
  compact = false,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
  compact?: boolean;
}) {
  const accentFg = contrastTextForHex(accent);
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const homeHref = base || '/';
  const telLink = phoneHref(data.publicPhone);
  const navItems = buildDefaultTemplateNavPages(data.baseHref).slice(0, 3);
  void compact;

  const headerBg =
    archetype.id === 'urban-cage'
      ? '#FFFFFF'
      : archetype.id === 'pavilion-club'
        ? 'rgba(250, 248, 245, 0.94)'
        : archetype.id === 'sunset-social'
          ? 'rgba(253, 251, 247, 0.94)'
          : archetype.id === 'sunday-league'
            ? 'rgba(245, 242, 235, 0.94)'
            : archetype.mode === 'dark'
              ? 'rgba(9, 13, 22, 0.85)'
              : 'rgba(255, 255, 255, 0.94)';

  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] backdrop-blur-xl',
        archetype.id === 'urban-cage' && 'border-b-2',
      )}
      style={{
        backgroundColor: headerBg,
        borderColor: archetype.border,
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
        <Link href={homeHref} className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {data.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.logoUrl}
              alt=""
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span
              className={cn(
                'grid size-9 shrink-0 place-items-center text-xs font-bold uppercase',
                archetype.id === 'urban-cage'
                  ? 'border-2 border-[#09090B]'
                  : archetype.id === 'sunset-social' || archetype.id === 'sunday-league'
                    ? 'rounded-full'
                    : 'rounded-lg',
              )}
              style={{
                backgroundColor: accent,
                color: accentFg,
                boxShadow: archetype.id === 'urban-cage' ? '2px 2px 0px #09090B' : undefined,
              }}
            >
              {data.name.trim().slice(0, 2).toUpperCase() || 'BT'}
            </span>
          )}
          <div className="min-w-0">
            <p
              className={cn(
                'truncate text-sm font-bold sm:text-base',
                archetype.id === 'urban-cage' && 'uppercase tracking-wide',
              )}
              style={{ fontFamily: archetype.headingFont, color: archetype.text }}
            >
              {data.name}
            </p>
            <p className="truncate text-[11px]" style={{ color: archetype.muted }}>
              {[data.locality, data.city].filter(Boolean).join(', ')}
            </p>
          </div>
        </Link>

        <nav aria-label="Venue pages" className="hidden items-center gap-4 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="text-xs font-semibold transition-opacity hover:opacity-75"
              style={{ color: archetype.muted }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {telLink ? (
            <a
              href={telLink}
              aria-label={`Call ${data.name}`}
              className="grid size-11 shrink-0 place-items-center rounded-xl border transition-opacity hover:opacity-80"
              style={{ borderColor: archetype.border, color: archetype.text }}
            >
              <Phone className="size-4" aria-hidden />
            </a>
          ) : null}

          <Link
            href={`${base}#slots`}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap px-4 text-xs font-bold transition-transform active:scale-[0.98]',
              archetype.id === 'urban-cage'
                ? 'border-2 border-[#09090B] uppercase tracking-wider'
                : 'rounded-full',
            )}
            style={{
              backgroundColor: accent,
              color: accentFg,
              boxShadow: archetype.id === 'urban-cage' ? '3px 3px 0px #09090B' : undefined,
            }}
          >
            Book slot
          </Link>
        </div>
      </div>
    </header>
  );
}

export function VenueOptionalSections({
  data,
  archetype,
  accent,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
}) {
  return (
    <>
      {data.offers.length > 0 ? (
        <section id="offers" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
            Current offers
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.offers.map((offer) => (
              <div
                key={offer.title}
                className="border p-4"
                style={{
                  backgroundColor: archetype.surface,
                  borderColor: archetype.border,
                  borderRadius: archetype.radius,
                }}
              >
                {offer.badge ? (
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase"
                    style={{ backgroundColor: accent, color: contrastTextForHex(accent) }}
                  >
                    {offer.badge}
                  </span>
                ) : null}
                <p className="mt-2 text-sm font-bold">{offer.title}</p>
                {offer.description ? (
                  <p className="mt-1 text-xs leading-5" style={{ color: archetype.muted }}>
                    {offer.description}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {data.reviews.length > 0 ? (
        <section id="reviews" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
            Player reviews
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.reviews.slice(0, 6).map((review) => (
              <article
                key={review.id}
                className="border p-4"
                style={{
                  backgroundColor: archetype.surface,
                  borderColor: archetype.border,
                  borderRadius: archetype.radius,
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{review.customerName}</span>
                  <span style={{ color: accent }}>{review.rating.toFixed(1)} / 5</span>
                </div>
                {review.comment ? (
                  <p className="mt-2 text-xs leading-5" style={{ color: archetype.muted }}>
                    {review.comment}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {data.faq.length > 0 ? (
        <section id="faq" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <h2 className="text-xl font-bold" style={{ fontFamily: archetype.headingFont }}>
            Frequently asked questions
          </h2>
          <div
            className="mt-4 divide-y border px-4"
            style={{
              backgroundColor: archetype.surface,
              borderColor: archetype.border,
              borderRadius: archetype.radius,
            }}
          >
            {data.faq.map((item, idx) => (
              <details key={item.question} className="py-3.5" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                </summary>
                <p className="mt-2 text-xs leading-6" style={{ color: archetype.muted }}>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

export function VenueSubdomainFooter({
  data,
  archetype,
  accent,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  accent: string;
}) {
  const formattedPhone = formatIndianPhone(data.publicPhone);
  const tel = phoneHref(data.publicPhone);
  const base = (data.baseHref || '').replace(/\/+$/, '');
  const footerLinks =
    data.navPages && data.navPages.length > 0 ? data.navPages : buildDefaultTemplateNavPages(data.baseHref);

  return (
    <footer
      className="mt-10 border-t pt-8 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-10"
      style={{ borderColor: archetype.border, backgroundColor: archetype.surface }}
    >
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-3.5 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold" style={{ fontFamily: archetype.headingFont }}>
              {data.name}
            </p>
            {data.isVerified ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: accent, color: contrastTextForHex(accent) }}
              >
                <ShieldCheck className="size-3" aria-hidden /> Verified Venue
              </span>
            ) : null}
          </div>
          <p className="flex items-center gap-1.5 text-xs" style={{ color: archetype.muted }}>
            <MapPin className="size-3.5" aria-hidden />
            {[data.address, data.locality, data.city].filter(Boolean).join(', ')}
          </p>
          {formattedPhone && tel ? (
            <a href={tel} className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline">
              <Phone className="size-3.5" style={{ color: accent }} aria-hidden />
              {formattedPhone}
            </a>
          ) : null}
        </div>

        <nav aria-label="Footer venue pages" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {footerLinks.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="text-xs font-semibold hover:underline"
              style={{ color: archetype.muted }}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`${base}/policies`}
            className="text-xs font-semibold hover:underline"
            style={{ color: archetype.muted }}
          >
            Policies
          </Link>
        </nav>

        <Link
          href="https://bookturfly.in"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-full border px-3.5 text-[11px] font-bold sm:self-center"
          style={{ borderColor: archetype.border, color: archetype.muted }}
        >
          Powered by BookTurfly <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </footer>
  );
}

export function VenueTemplateShell({
  data,
  archetype,
  children,
}: {
  data: VenueTemplateData;
  archetype: VenueArchetypeDefinition;
  children: React.ReactNode;
}) {
  const accent = data.accentColor || archetype.defaultAccent;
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
      className="flex min-h-dvh flex-col overflow-x-clip"
    >
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={ARCHETYPE_FONT_HREF} />
      <VenueSubdomainHeader data={data} archetype={archetype} accent={accent} />
      <div className="flex-1">{children}</div>
      <VenueSubdomainFooter data={data} archetype={archetype} accent={accent} />
    </div>
  );
}
