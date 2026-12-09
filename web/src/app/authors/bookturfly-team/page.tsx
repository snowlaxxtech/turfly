import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronRight,
  Clock3,
  Globe,
  Mail,
  MessageCircle,
  Wallet,
} from 'lucide-react';
import { BlogCoverArt } from '@/components/blog/BlogCoverArt';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { BLOG_ARTICLES, type BlogArticle } from '@/lib/blog/articles';
import { resolveAppUrl } from '@/lib/app-url';
import { buildBreadcrumbJsonLd, SITE_NAME } from '@/lib/seo';
import {
  businessEmailHref,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';

type RichBlogArticle = BlogArticle & {
  coverImage?: string;
  coverAlt?: string;
  trendTag?: string;
};

const AUTHOR_PATH = '/authors/bookturfly-team';
const AUTHOR_TITLE = `${SITE_CONFIG.founderName} - ${SITE_CONFIG.founderRole}, ${SITE_NAME}`;
const AUTHOR_DESCRIPTION = `${SITE_CONFIG.founderName} (${SITE_CONFIG.founderRole}) publishes practical playbooks on 0% commission direct turf booking systems, Indian UPI settlement, and local SEO for sports venues at ${SITE_CONFIG.brandDomain}.`;

export const metadata: Metadata = {
  title: AUTHOR_TITLE,
  description: AUTHOR_DESCRIPTION,
  alternates: { canonical: AUTHOR_PATH },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    url: AUTHOR_PATH,
    title: AUTHOR_TITLE,
    description: AUTHOR_DESCRIPTION,
    images: [
      {
        url: '/brand/turfly-og.png',
        width: 1200,
        height: 630,
        alt: AUTHOR_TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: AUTHOR_TITLE,
    description: AUTHOR_DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
};

const EXPERTISE_AREAS = [
  {
    icon: Building2,
    title: 'Direct Turf Booking Systems',
    body: 'Designing multi-court Postgres slot holds, walk-in caretaker consoles, and branded venue storefronts (yourturf.bookturfly.in) so Friday-night clashes and notebook errors disappear.',
  },
  {
    icon: Wallet,
    title: 'Direct Bank Settlement via Razorpay',
    body: 'Structuring venue-scoped Razorpay Technology Partner OAuth and Pay-at-Venue flows where slot revenue settles straight into the turf owner bank account at 0% BookTurfly commission (negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).',
  },
  {
    icon: Globe,
    title: 'Local SEO for Sports Venues',
    body: 'Helping box cricket, football, badminton, and pickleball venues climb Google Maps with Book Online links, 360 virtual tours, review QR loops, and SportsActivityLocation schema.',
  },
] as const;

function formatEditorialDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export default async function BookTurflyTeamAuthorPage() {
  const ctx = await getGuardContext();
  const appUrl = resolveAppUrl();
  const articles = BLOG_ARTICLES as RichBlogArticle[];

  const latestUpdated =
    articles.reduce(
      (latest, article) =>
        article.updatedAt > latest ? article.updatedAt : latest,
      '2026-12-05'
    ) || '2026-12-05';

  const waLink = whatsappHref(
    'Hi BookTurfly team, I read your playbooks and want to discuss setting up my turf website.'
  );

  const breadcrumbs = buildBreadcrumbJsonLd(appUrl, [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    { name: SITE_CONFIG.founderName, path: AUTHOR_PATH },
  ]);

  const profilePageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: `${appUrl}${AUTHOR_PATH}`,
    name: AUTHOR_TITLE,
    description: AUTHOR_DESCRIPTION,
    dateModified: latestUpdated,
    inLanguage: 'en-IN',
    mainEntity: {
      '@type': 'Organization',
      '@id': `${appUrl}${AUTHOR_PATH}#team`,
      name: SITE_CONFIG.founderName,
      description:
        'Product and editorial desk at BookTurfly, building 0% commission direct booking websites, Postgres slot-hold calendars, and direct UPI operations tools for Indian sports venues.',
      url: `${appUrl}${AUTHOR_PATH}`,
      email: SITE_CONFIG.businessEmail,
      telephone: SITE_CONFIG.businessPhone,
      parentOrganization: {
        '@type': 'Organization',
        '@id': `${appUrl}#organization`,
        name: SITE_NAME,
        url: appUrl,
      },
      knowsAbout: [
        'Direct Turf Booking Systems',
        'Indian UPI Settlement',
        'Local SEO for Sports Venues',
        'Google Business Profile Optimization',
        'Multi-Court Slot Inventory & Postgres Holds',
        'Sports Venue Operations in India',
      ],
      sameAs: [appUrl, `${appUrl}/about`],
    },
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <PublicNavbar user={ctx.user} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(profilePageJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <main id="main-content" className="flex-1">
        {/* Author Header & Bio */}
        <section className="border-b border-border bg-background py-10 sm:py-16">
          <div className="container-wide max-w-5xl">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground"
            >
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-primary"
              >
                Home
              </Link>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
              <Link
                href="/blog"
                className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-primary"
              >
                Blog
              </Link>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
              <span className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                {SITE_CONFIG.founderName}
              </span>
            </nav>

            <div className="mt-6 rounded-3xl border border-border bg-card p-6 sm:p-10">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <div
                  aria-hidden="true"
                  className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-2xl font-bold tracking-tight text-primary-foreground sm:size-24 sm:text-3xl"
                >
                  BT
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Editorial &amp; Product Desk
                  </p>
                  <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
                    {SITE_CONFIG.founderName}
                  </h1>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">
                    {SITE_CONFIG.founderRole}, {SITE_NAME} ({SITE_CONFIG.brandDomain})
                  </p>

                  <div className="mt-4 space-y-3 text-sm leading-7 text-foreground/85 sm:text-base">
                    <p>
                      The {SITE_CONFIG.founderName} builds{' '}
                      <Link
                        href="/"
                        className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                      >
                        BookTurfly
                      </Link>
                      , a flat-fee venue operating system built for Indian box cricket, football, badminton, and pickleball turf owners.
                    </p>
                    <p>
                      After seeing independent turf operators lose 10% to 15% of repeat evening revenue to aggregator commissions while battling static UPI screenshot clashes at the gate, we built BookTurfly around Postgres slot holds, venue-scoped UPI payouts, and owner-controlled Google Maps and WhatsApp booking flows.
                    </p>
                  </div>

                  {/* Direct Business Links */}
                  <div className="mt-6 flex flex-wrap gap-2.5 border-t border-border pt-5">
                    <Link
                      href="/contact"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      Contact BookTurfly
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>

                    {waLink ? (
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 text-xs font-semibold text-primary transition-colors hover:border-primary/50"
                      >
                        <MessageCircle className="size-3.5" aria-hidden />
                        WhatsApp Business
                      </a>
                    ) : null}

                    <a
                      href={businessEmailHref('Question about BookTurfly playbooks')}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      <Mail className="size-3.5 text-primary" aria-hidden />
                      {SITE_CONFIG.businessEmail}
                    </a>

                    <Link
                      href="/about"
                      className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      About BookTurfly
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Areas of Expertise */}
        <section
          aria-labelledby="expertise-heading"
          className="border-b border-border bg-card py-12 sm:py-16"
        >
          <div className="container-wide max-w-5xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Core focus areas
            </p>
            <h2
              id="expertise-heading"
              className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-3xl"
            >
              What our team builds and writes about for{' '}
              <span className="font-serif font-normal italic text-primary">
                Indian turf operators.
              </span>
            </h2>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {EXPERTISE_AREAS.map((area) => {
                const Icon = area.icon;
                return (
                  <div
                    key={area.title}
                    className="rounded-2xl border border-border bg-background p-6"
                  >
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                      {area.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {area.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Complete Published Playbooks List */}
        <section
          aria-labelledby="published-playbooks-heading"
          className="container-wide max-w-6xl py-12 sm:py-16"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Complete editorial archive
              </p>
              <h2
                id="published-playbooks-heading"
                className="mt-1.5 font-display text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-3xl"
              >
                Published playbooks on BookTurfly ({articles.length})
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              Browse by category
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <article
                key={article.slug}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-primary/40"
              >
                <div>
                  <Link href={`/blog/${article.slug}`} className="block">
                    <BlogCoverArt
                      theme={article.coverTheme}
                      category={article.category}
                      title={article.title}
                      coverImage={article.coverImage}
                      coverAlt={article.coverAlt}
                      trendTag={article.trendTag}
                      size="card"
                    />
                  </Link>
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">
                        {article.category}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock3 className="size-3.5 text-primary" aria-hidden />
                        {article.readMinutes} min read
                      </span>
                    </div>
                    <h3 className="mt-3.5 font-display text-lg font-bold leading-snug tracking-[-0.02em] text-foreground">
                      <Link
                        href={`/blog/${article.slug}`}
                        className="hover:text-primary"
                      >
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {article.excerpt}
                    </p>
                  </div>
                </div>

                <div className="mx-6 flex items-center justify-between border-t border-border py-3.5">
                  <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                    <Calendar className="size-3.5 text-primary" aria-hidden />
                    <time dateTime={article.updatedAt}>
                      {formatEditorialDate(article.updatedAt)}
                    </time>
                  </span>
                  <Link
                    href={`/blog/${article.slug}`}
                    className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    Read playbook
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {/* Closing CTA */}
          <div className="mt-14 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                  Built for Indian sports venues
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                  Ready to own your turf bookings at 0% commission?
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Preview your branded booking website, try the free owner tools, or launch your live venue desk in 2-3 hours.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Get my turf online
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/turf-booking-software"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Turf booking software
                </Link>
                <Link
                  href="/tools"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Free owner tools
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
