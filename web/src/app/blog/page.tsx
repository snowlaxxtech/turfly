import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, User } from 'lucide-react';
import {
  BlogDirectoryClient,
  type RichBlogArticleItem,
} from '@/components/blog/BlogDirectoryClient';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  type BlogCategory,
} from '@/lib/blog/articles';
import { resolveAppUrl } from '@/lib/app-url';
import { breadcrumbJsonLd } from '@/lib/seo';
import { SITE_CONFIG } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Turf Owner Playbooks: Direct Bookings & SEO',
  description:
    'Playbooks for Indian turf owners: 0% commission direct bookings, Google Maps #1 rankings, WhatsApp quick replies, and 5-min UPI slot holds.',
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
    title: 'Turf Owner Playbooks: Direct Bookings & SEO | BookTurfly',
    description:
      'Playbooks for Indian turf owners: 0% commission direct bookings, Google Maps SEO, WhatsApp templates, and UPI slot holds.',
    images: [
      {
        url: '/blog/revenue-pricing-turf.jpg',
        width: 1080,
        height: 603,
        alt: 'BookTurfly direct booking playbooks for Indian turf owners',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Turf Owner Playbooks: Direct Bookings & SEO | BookTurfly',
    description:
      'Playbooks for Indian turf owners: 0% commission direct bookings, Google Maps SEO, and 5-min UPI holds.',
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

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const resolvedParams = await searchParams;
  const activeCategory = resolveCategory(resolvedParams.category);
  const allArticles = BLOG_ARTICLES as RichBlogArticleItem[];

  const appUrl = resolveAppUrl();
  const breadcrumbs = breadcrumbJsonLd('/blog', appUrl);
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'BookTurfly Blog',
    description:
      'Playbooks for Indian turf owners on direct bookings, local SEO, social marketing, and zero-commission operations.',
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
      <PublicNavbar user={null} />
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
        <section className="bg-background pt-12 pb-6 sm:pt-16 lg:pt-20">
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
          </div>
        </section>

        <BlogDirectoryClient
          articles={allArticles}
          categories={BLOG_CATEGORIES}
          initialCategory={activeCategory}
          defaultAuthorName={SITE_CONFIG.founderName}
        />
      </main>

      <PublicFooter />
    </div>
  );
}
