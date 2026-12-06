import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock3, User } from 'lucide-react';
import { BlogCoverArt } from '@/components/blog/BlogCoverArt';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  type BlogArticle,
  type BlogCategory,
} from '@/lib/blog/articles';
import { resolveAppUrl } from '@/lib/app-url';
import { breadcrumbJsonLd } from '@/lib/seo';
import { SITE_CONFIG } from '@/lib/site-config';

type RichBlogArticle = BlogArticle & {
  coverImage?: string;
  coverAlt?: string;
  authorSlug?: string;
  authorRole?: string;
  trendTag?: string;
};

export const metadata: Metadata = {
  title: 'Blog - Direct Booking & Growth Playbooks for Indian Turf Owners',
  description:
    'Practical playbooks for Indian box cricket, football, badminton, and pickleball turf owners: 0% commission direct bookings, Google Maps #1 rankings, 360 tours, WhatsApp quick replies, and UPI slot holds.',
  alternates: { canonical: '/blog' },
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
    url: '/blog',
    title: 'BookTurfly Blog - Playbooks for Indian Turf Owners',
    description:
      'Actionable playbooks on 0% commission direct bookings, Google Business Profile setup, Instagram & WhatsApp workflows, and conflict-free turf operations.',
    images: [
      {
        url: '/blog/revenue-pricing-turf.jpg',
        width: 1376,
        height: 768,
        alt: 'BookTurfly direct booking playbooks for Indian turf owners',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BookTurfly Blog - Playbooks for Indian Turf Owners',
    description:
      'Actionable playbooks on 0% commission direct bookings, Google Maps SEO, WhatsApp templates, and UPI slot holds.',
    images: ['/blog/revenue-pricing-turf.jpg'],
  },
};

function resolveCategory(
  raw: string | string[] | undefined
): BlogCategory | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  return (
    BLOG_CATEGORIES.find((cat) => cat.toLowerCase() === value.toLowerCase()) ??
    null
  );
}

function resolveAuthorName(article: RichBlogArticle): string {
  if (!article.author || article.author === 'BookTurfly Editorial Team') {
    return SITE_CONFIG.founderName;
  }
  return article.author;
}

function resolveAuthorSlug(article: RichBlogArticle): string {
  return article.authorSlug?.trim() || 'bookturfly-team';
}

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

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const [ctx, resolvedParams] = await Promise.all([
    getGuardContext(),
    searchParams,
  ]);
  const activeCategory = resolveCategory(resolvedParams.category);
  const allArticles = BLOG_ARTICLES as RichBlogArticle[];
  const visibleArticles = activeCategory
    ? allArticles.filter((article) => article.category === activeCategory)
    : allArticles;

  const leadArticle = visibleArticles[0] ?? null;
  const gridArticles = visibleArticles.slice(1);

  const appUrl = resolveAppUrl();
  const breadcrumbs = breadcrumbJsonLd('/blog', appUrl);
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'BookTurfly Blog',
    description:
      'Practical playbooks for Indian turf and sports venue owners on direct bookings, local SEO, social marketing, and zero-commission operations.',
    url: `${appUrl}/blog`,
    inLanguage: 'en-IN',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: allArticles.length,
      itemListElement: allArticles.map((article, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: article.title,
        url: `${appUrl}/blog/${article.slug}`,
      })),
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
          __html: JSON.stringify(collectionJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <main id="main-content" className="flex-1">
        {/* Editorial Magazine Masthead */}
        <section className="border-b border-border bg-background py-12 sm:py-16 lg:py-20">
          <div className="container-wide max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                {allArticles.length} Field-tested owner playbooks
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold text-muted-foreground">
                <Link
                  href="/authors/bookturfly-team"
                  className="inline-flex min-h-11 items-center gap-1.5 hover:text-primary"
                >
                  <User className="size-3.5 text-primary" aria-hidden />
                  By {SITE_CONFIG.founderName}
                </Link>
                <Link
                  href="/turf-booking-software"
                  className="inline-flex min-h-11 items-center gap-1 text-primary hover:underline"
                >
                  Turf booking software
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>

            <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
              Direct booking &amp; growth playbooks for{' '}
              <span className="font-serif font-normal italic text-primary">
                Indian turf owners.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              Practical, rupee-verified guides on shifting repeat teams to 0% commission, climbing Google Maps, running WhatsApp Business desks, and ending Friday-night double bookings.
            </p>

            {/* Horizontal-scroll mobile category filters */}
            <nav
              aria-label="Filter articles by category"
              className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            >
              <Link
                href="/blog"
                className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-semibold transition-colors ${
                  activeCategory === null
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:border-primary/40 hover:text-primary'
                }`}
              >
                All playbooks ({allArticles.length})
              </Link>
              {BLOG_CATEGORIES.map((category) => {
                const count = allArticles.filter(
                  (a) => a.category === category
                ).length;
                const isActive = activeCategory === category;
                return (
                  <Link
                    key={category}
                    href={`/blog?category=${encodeURIComponent(category)}`}
                    className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-foreground hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    {category} ({count})
                  </Link>
                );
              })}
            </nav>
          </div>
        </section>

        <section className="container-wide max-w-6xl py-10 sm:py-14">
          {/* Featured Lead Playbook Card */}
          {leadArticle ? (
            <article className="group overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-primary/40">
              <div className="grid lg:grid-cols-[1.2fr_1fr]">
                <Link
                  href={`/blog/${leadArticle.slug}`}
                  className="block p-3 sm:p-4 lg:p-5"
                >
                  <BlogCoverArt
                    theme={leadArticle.coverTheme}
                    category={leadArticle.category}
                    title={leadArticle.title}
                    coverImage={leadArticle.coverImage}
                    coverAlt={leadArticle.coverAlt}
                    size="hero"
                    priority
                  />
                </Link>

                <div className="flex flex-col justify-between p-6 pt-2 sm:p-8 lg:py-8 lg:pl-2 lg:pr-8">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-primary">
                        Featured - {leadArticle.category}
                      </span>
                      {leadArticle.trendTag ? (
                        <span className="rounded-full border border-border bg-secondary px-3 py-1 text-muted-foreground">
                          {leadArticle.trendTag}
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-4 font-display text-2xl font-bold leading-snug tracking-[-0.025em] text-foreground sm:text-3xl">
                      <Link
                        href={`/blog/${leadArticle.slug}`}
                        className="hover:text-primary"
                      >
                        {leadArticle.title}
                      </Link>
                    </h2>

                    <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-[0.96rem]">
                      {leadArticle.excerpt}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-border pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                      <Link
                        href={`/authors/${resolveAuthorSlug(leadArticle)}`}
                        className="inline-flex min-h-11 items-center gap-2 font-semibold text-foreground hover:text-primary"
                      >
                        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                          BT
                        </span>
                        {resolveAuthorName(leadArticle)}
                      </Link>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="size-3.5 text-primary" aria-hidden />
                          {leadArticle.readMinutes} min read
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5 text-primary" aria-hidden />
                          <time dateTime={leadArticle.updatedAt}>
                            {formatEditorialDate(leadArticle.updatedAt)}
                          </time>
                        </span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <Link
                        href={`/blog/${leadArticle.slug}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                      >
                        Read full playbook
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ) : null}

          {/* 3-Column Magazine Grid */}
          {gridArticles.length > 0 ? (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {gridArticles.map((article) => (
                <article
                  key={article.slug}
                  className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-primary/40"
                >
                  <div>
                    <Link
                      href={`/blog/${article.slug}`}
                      className="block focus:outline-none"
                    >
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
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">
                          {article.category}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock3 className="size-3.5 text-primary" aria-hidden />
                          {article.readMinutes} min read
                        </span>
                      </div>
                      <h2 className="mt-3.5 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-foreground">
                        <Link
                          href={`/blog/${article.slug}`}
                          className="hover:text-primary"
                        >
                          {article.title}
                        </Link>
                      </h2>
                      <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
                        {article.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="mx-6 flex items-center justify-between gap-3 border-t border-border py-3.5">
                    <Link
                      href={`/authors/${resolveAuthorSlug(article)}`}
                      className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary"
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        BT
                      </span>
                      <span className="max-w-[140px] truncate">
                        {resolveAuthorName(article)}
                      </span>
                    </Link>
                    <Link
                      href={`/blog/${article.slug}`}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      Read guide
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {/* Closing Conversion Banner */}
          <div className="mt-14 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                  0% booking commission
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                  Launch your branded turf booking site in 48 hours at ₹1,499/month.
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Includes live slot calendar, 10-minute UPI holds, walk-in caretaker desk, and direct Razorpay payouts to your bank.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-slate-300">
                  <Link
                    href="/turf-booking-software"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Explore Turf Booking Software
                  </Link>
                  <Link
                    href="/authors/bookturfly-team"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Meet the BookTurfly Team
                  </Link>
                  <Link
                    href="/tools"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Free Owner Tools
                  </Link>
                </div>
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
                  href="/#live-preview"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Preview my turf site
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
