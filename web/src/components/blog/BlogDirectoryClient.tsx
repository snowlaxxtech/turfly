'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock3 } from 'lucide-react';
import { BlogCoverArt } from '@/components/blog/BlogCoverArt';
import { ExpandableSearch } from '@/components/ui/ExpandableSearch';
import { MomentumStrip } from '@/components/ui/MomentumStrip';
import type { BlogArticle, BlogCategory } from '@/lib/blog/articles';

export type RichBlogArticleItem = BlogArticle & {
  coverImage?: string;
  coverAlt?: string;
  authorSlug?: string;
  authorRole?: string;
  trendTag?: string;
};

function resolveAuthorName(article: RichBlogArticleItem, defaultName: string): string {
  if (!article.author || article.author === 'BookTurfly Editorial Team') {
    return defaultName;
  }
  return article.author;
}

function resolveAuthorSlug(article: RichBlogArticleItem): string {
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

export function BlogDirectoryClient({
  articles,
  categories,
  initialCategory = null,
  defaultAuthorName,
}: {
  articles: readonly RichBlogArticleItem[];
  categories: readonly BlogCategory[];
  initialCategory?: BlogCategory | null;
  defaultAuthorName: string;
}) {
  const [activeCategory, setActiveCategory] = React.useState<BlogCategory | null>(
    initialCategory
  );
  const [searchQuery, setSearchQuery] = React.useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleArticles = articles.filter((a) => {
    if (activeCategory && a.category !== activeCategory) return false;
    if (!normalizedQuery) return true;
    const haystack = [a.title, a.description, a.excerpt, a.category, ...(a.keywords || [])]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const leadArticle = visibleArticles[0] ?? null;
  const gridArticles = visibleArticles.slice(1);

  return (
    <>
      <div className="border-b border-border bg-background pb-10">
        <div className="container-wide max-w-6xl">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <MomentumStrip className="-mx-4 px-4 pb-1 sm:mx-0 sm:px-0" ariaLabel="Filter articles by category">
              <div
                role="tablist"
                aria-label="Filter articles by category"
                className="flex w-max gap-2 sm:w-auto sm:flex-wrap"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === null}
                  onClick={() => setActiveCategory(null)}
                  className={`bt-toggle-squash inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-semibold ${
                    activeCategory === null
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  All playbooks ({articles.length})
                </button>
                {categories.map((category) => {
                  const count = articles.filter((a) => a.category === category).length;
                  const isActive = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(category)}
                      className={`bt-toggle-squash inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-semibold ${
                        isActive
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      {category} ({count})
                    </button>
                  );
                })}
              </div>
            </MomentumStrip>

            <ExpandableSearch
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search guides, UPI, SEO..."
              label="Search"
              className="shrink-0"
            />
          </div>
        </div>
      </div>

      <section className="container-wide max-w-6xl py-10 sm:py-14">
        {leadArticle ? (
          <article className="group overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-primary/40">
            <div className="grid lg:grid-cols-[1.2fr_1fr]">
              <Link href={`/blog/${leadArticle.slug}`} className="block p-3 sm:p-4 lg:p-5">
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
                    <Link href={`/blog/${leadArticle.slug}`} className="hover:text-primary">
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
                      {resolveAuthorName(leadArticle, defaultAuthorName)}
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

        {gridArticles.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {gridArticles.map((article) => (
              <article
                key={article.slug}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-primary/40"
              >
                <div>
                  <Link href={`/blog/${article.slug}`} className="block focus:outline-none">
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
                      <Link href={`/blog/${article.slug}`} className="hover:text-primary">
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
                      {resolveAuthorName(article, defaultAuthorName)}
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

        <div className="mt-14 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                0% booking commission
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                Launch your branded turf booking site in 2-3 hours with 0% commission.
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Includes live slot calendar, 5-minute UPI holds, walk-in caretaker desk, and direct Razorpay payouts to your bank.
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
    </>
  );
}
