import Link from 'next/link';
import type { ComponentType } from 'react';
import {
  ArrowUpRight,
  Facebook,
  Globe,
  Instagram,
  MapPin,
  Phone,
  Youtube,
} from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import {
  formatIndianPhone,
  phoneHref,
  resolveAddressLines,
  resolveSectionLinks,
  resolveSocialLinks,
  safeImageUrl,
} from '../section-props';
import { SectionContainer } from '../section-skeleton';

const SOCIAL_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  instagram: Instagram,
  facebook: Facebook,
  youtube: Youtube,
  website: Globe,
  x: Globe,
};

export function FooterSection(context: VenueSectionContext) {
  const { venue, media, social, content, policiesHref, enabledSections, pages } = context;
  const anchorLinks = resolveSectionLinks(enabledSections);
  const links = pages && pages.length > 0
    ? pages.map((page) => ({ id: page.id as string, label: page.label, href: page.href }))
    : anchorLinks;
  const socialLinks = resolveSocialLinks(social);
  const addressLines = resolveAddressLines({ venue, content });
  const phone = venue.publicPhone
    ? { label: formatIndianPhone(venue.publicPhone) || venue.publicPhone, href: phoneHref(venue.publicPhone) }
    : null;
  const tagline = venue.tagline?.trim() || null;
  const logoUrl = safeImageUrl(media.logoUrl);

  return (
    <footer
      id="footer"
      aria-label={`${venue.name} footer`}
      className="mt-12 border-t border-border bg-card"
    >
      <SectionContainer className="grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr] lg:gap-8 lg:py-14">
        <div className="max-w-sm">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt=""
                className="size-10 shrink-0 rounded-md border border-border object-cover"
              />
            ) : (
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
                {venue.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <p className="min-w-0 break-words font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              {venue.name}
            </p>
          </div>

          {tagline ? (
            <p className="mt-3 font-serif text-base italic leading-snug text-muted-foreground">
              {tagline}
            </p>
          ) : null}

          {addressLines.length > 0 ? (
            <address className="mt-4 flex gap-2 not-italic text-xs leading-5 text-muted-foreground">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
              <span>
                {addressLines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </span>
            </address>
          ) : null}

          {phone?.href ? (
            <a
              href={phone.href}
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <Phone className="size-3.5 text-primary" aria-hidden />
              {phone.label}
            </a>
          ) : null}
        </div>

        <nav aria-labelledby="venue-footer-explore">
          <h3
            id="venue-footer-explore"
            className="eyebrow text-muted-foreground"
          >
            Explore
          </h3>
          {links.length > 0 ? (
            <ul className="mt-3 grid grid-cols-2 gap-x-5 sm:grid-cols-1">
              {links.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Website sections are managed by the venue.
            </p>
          )}
        </nav>

        <div>
          <h3 className="eyebrow text-muted-foreground">More</h3>
          <ul className="mt-3 grid gap-1">
            {policiesHref ? (
              <li>
                <Link
                  href={policiesHref}
                  className="inline-flex min-h-11 items-center text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  Booking policies
                </Link>
              </li>
            ) : null}
            <li>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                Bookings run on BookTurfly
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            </li>
          </ul>

          {socialLinks.length > 0 ? (
            <div className="mt-4 border-t border-border pt-4">
              <h3 className="eyebrow text-muted-foreground">Follow</h3>
              <ul className="mt-2 flex flex-wrap gap-1">
                {socialLinks.map((link) => {
                  const Icon = SOCIAL_ICONS[link.key] ?? Globe;
                  return (
                    <li key={link.key}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={link.label}
                        className="grid size-11 place-items-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        <Icon className="size-4" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      </SectionContainer>

      <div className="border-t border-border">
        <SectionContainer className="flex flex-col items-start justify-between gap-2 py-5 sm:flex-row sm:items-center">
          <p className="text-[11px] leading-5 text-muted-foreground">
            Prices and availability are confirmed on the booking calendar.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {venue.locality}, {venue.city}
            </p>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              Powered by BookTurfly <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          </div>
        </SectionContainer>
      </div>
    </footer>
  );
}
