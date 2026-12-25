import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Lightbulb,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import {
  ArticleReadingProgress,
  CopyableCallout,
  ShareArticleBar,
  TableOfContents,
  type TocItem,
} from '@/components/blog/ArticleReadingChrome';
import {
  BlogCoverArt,
  resolveBlogCoverImage,
} from '@/components/blog/BlogCoverArt';
import {
  InlineMarkdown,
  stripInlineMarkdown,
} from '@/components/blog/InlineMarkdown';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import {
  BLOG_ARTICLES,
  getBlogArticle,
  getBlogSeoTitle,
  getRelatedArticles,
  type BlogArticle,
  type BlogSection,
} from '@/lib/blog/articles';
import { resolveAppUrl } from '@/lib/app-url';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  SITE_NAME,
} from '@/lib/seo';
import { SITE_CONFIG } from '@/lib/site-config';

interface RichSectionStep {
  title: string;
  detail: string;
}

interface RichSectionTable {
  caption?: string;
  headers: readonly string[];
  rows: ReadonlyArray<readonly string[]>;
}

interface RichSectionCallout {
  title: string;
  body: string;
  variant?: 'tip' | 'math' | 'template' | string;
}

type RichBlogSection = BlogSection & {
  id?: string;
  steps?: ReadonlyArray<RichSectionStep>;
  table?: RichSectionTable;
  callout?: RichSectionCallout;
};

type RichBlogArticle = BlogArticle & {
  coverImage?: string;
  coverAlt?: string;
  authorSlug?: string;
  authorRole?: string;
  trendTag?: string;
};

const DEFAULT_AUTHOR_SLUG = 'bookturfly-team';

function resolveAuthorInfo(article: RichBlogArticle) {
  const authorName =
    !article.author || article.author === 'BookTurfly Editorial Team'
      ? SITE_CONFIG.founderName
      : article.author;
  const authorSlug = article.authorSlug?.trim() || DEFAULT_AUTHOR_SLUG;
  const authorRole = article.authorRole?.trim() || SITE_CONFIG.founderRole;
  return { authorName, authorSlug, authorRole };
}

function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'section';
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

function estimateWordCount(
  article: RichBlogArticle,
  sections: RichBlogSection[]
): number {
  const chunks: string[] = [
    article.title,
    article.excerpt,
    article.keyTakeaway,
    ...article.takeaways,
    ...article.faqs.flatMap((faq) => [faq.question, faq.answer]),
  ];

  for (const section of sections) {
    chunks.push(section.heading, ...section.paragraphs);
    if (section.bullets) chunks.push(...section.bullets);
    if (section.steps) {
      for (const step of section.steps) {
        chunks.push(step.title, step.detail);
      }
    }
    if (section.table) {
      if (section.table.caption) chunks.push(section.table.caption);
      chunks.push(...section.table.headers);
      for (const row of section.table.rows) {
        chunks.push(...row);
      }
    }
    if (section.callout) {
      chunks.push(section.callout.title, section.callout.body);
    }
  }

  return stripInlineMarkdown(chunks.join(' '))
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export const dynamicParams = false;
export const revalidate = 3600;

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticle(slug) as RichBlogArticle | undefined;
  if (!article) {
    return { title: 'Article not found', robots: { index: false, follow: false } };
  }

  const { authorName, authorSlug } = resolveAuthorInfo(article);
  const ogImageUrl = `/blog/${article.slug}/opengraph-image`;
  const seoTitle = getBlogSeoTitle(article);
  const rawDesc = (article.description || article.excerpt).trim();
  const seoDesc =
    rawDesc.length <= 155
      ? rawDesc
      : `${rawDesc.slice(0, 151).replace(/\s+\S*$/, '')}...`;

  return {
    title: seoTitle,
    description: seoDesc,
    keywords: article.keywords,
    authors: [{ name: authorName, url: `/authors/${authorSlug}` }],
    alternates: { canonical: `/blog/${article.slug}` },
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
      type: 'article',
      url: `/blog/${article.slug}`,
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDesc,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.category,
      authors: [authorName],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 675,
          alt: seoTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDesc,
      images: [ogImageUrl],
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rawArticle = getBlogArticle(slug);
  if (!rawArticle) notFound();

  const article: RichBlogArticle = rawArticle;
  const sections: RichBlogSection[] = article.sections;
  const { authorName, authorSlug, authorRole } = resolveAuthorInfo(article);

  const appUrl = resolveAppUrl();
  const related = getRelatedArticles(article.slug, 4) as RichBlogArticle[];

  const canonicalUrl = `${appUrl}/blog/${article.slug}`;
  const coverImagePath = resolveBlogCoverImage(
    article.category,
    article.coverImage
  );
  const coverImageUrl = absoluteUrl(appUrl, coverImagePath);
  const ogImageUrl = absoluteUrl(appUrl, `/blog/${article.slug}/opengraph-image`);
  const authorUrl = `${appUrl}/authors/${authorSlug}`;

  const usedIds = new Set<string>();
  const resolvedSections = sections.map((section, idx) => {
    const rawId = section.id?.trim() || slugifyHeading(section.heading);
    let id = rawId;
    if (usedIds.has(id)) {
      id = `${rawId}-${idx + 1}`;
    }
    usedIds.add(id);
    return { ...section, resolvedId: id };
  });

  const tocItems: TocItem[] = resolvedSections.map((section) => ({
    id: section.resolvedId,
    title: section.heading,
  }));
  if (article.faqs.length > 0) {
    tocItems.push({ id: 'article-faq', title: 'Frequently asked questions' });
  }

  const allSteps: RichSectionStep[] = resolvedSections.flatMap((section) =>
    section.steps ? [...section.steps] : []
  );

  const wordCount = estimateWordCount(article, sections);
  const seoTitle = getBlogSeoTitle(article);

  const breadcrumbs = buildBreadcrumbJsonLd(appUrl, [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    { name: seoTitle, path: `/blog/${article.slug}` },
  ]);

  const blogPostingJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${canonicalUrl}#article`,
    headline: article.title,
    description: article.excerpt,
    image: [
      {
        '@type': 'ImageObject',
        url: coverImageUrl,
        contentUrl: coverImageUrl,
        caption: article.coverAlt || `${article.title} — ${article.category} guide by ${SITE_NAME}`,
        width: 1200,
        height: 675,
      },
      {
        '@type': 'ImageObject',
        url: ogImageUrl,
        contentUrl: ogImageUrl,
        caption: seoTitle,
        width: 1200,
        height: 675,
      },
    ],
    articleSection: article.category,
    keywords: article.keywords.join(', '),
    wordCount,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: 'en-IN',
    isAccessibleForFree: true,
    url: canonicalUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    about: {
      '@type': 'SoftwareApplication',
      '@id': `${appUrl}#software`,
      name: `${SITE_NAME} Turf Operating System`,
      url: appUrl,
    },
    author: {
      '@type': 'Person',
      '@id': `${authorUrl}#person`,
      name: authorName,
      jobTitle: authorRole,
      url: authorUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${appUrl}/icons/icon-512.png`,
        width: 512,
        height: 512,
      },
    },
  };

  const howToJsonLd =
    allSteps.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: article.title,
          description: stripInlineMarkdown(article.excerpt),
          image: coverImageUrl,
          totalTime: `PT${Math.max(1, article.readMinutes)}M`,
          inLanguage: 'en-IN',
          step: allSteps.map((step, index) => ({
            '@type': 'HowToStep',
            position: index + 1,
            name: stripInlineMarkdown(step.title),
            text: stripInlineMarkdown(step.detail),
          })),
        }
      : null;

  const faqJsonLd = buildFaqJsonLd(
    article.faqs.map((faq) => ({
      question: stripInlineMarkdown(faq.question),
      answer: stripInlineMarkdown(faq.answer),
    }))
  );

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <ArticleReadingProgress />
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
          __html: JSON.stringify(blogPostingJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {howToJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(howToJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}

      <main id="main-content" className="flex-1 py-8 sm:py-12 lg:py-16">
        <article id="article-content" className="container-wide max-w-5xl">
          {/* Editorial Header */}
          <header className="mx-auto max-w-4xl">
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
              <span aria-current="page" className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                {article.category}
              </span>
            </nav>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-9 items-center rounded-full border border-primary/25 bg-primary/10 px-3.5 text-xs font-bold text-primary">
                {article.category}
              </span>
              {article.trendTag ? (
                <span className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-muted-foreground">
                  {article.trendTag}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-4xl lg:text-[2.75rem]">
              {article.title}
            </h1>

            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              {article.excerpt}
            </p>

            {/* Author Byline + Date + Share Bar */}
            <div className="mt-6 flex flex-col gap-4 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/authors/${authorSlug}`}
                  className="group inline-flex min-h-11 items-center gap-3"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tracking-wide text-primary-foreground">
                    BT
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="text-sm font-bold text-foreground group-hover:text-primary">
                      {authorName}
                    </span>
                    <span className="text-xs text-muted-foreground">{authorRole}</span>
                  </span>
                </Link>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-primary" aria-hidden />
                    Updated{' '}
                    <time dateTime={article.updatedAt}>
                      {formatEditorialDate(article.updatedAt)}
                    </time>
                  </span>
                  <span aria-hidden="true" className="text-border">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock3 className="size-3.5 text-primary" aria-hidden />
                    {article.readMinutes} min read
                  </span>
                </div>
              </div>

              <ShareArticleBar
                title={article.title}
                slug={article.slug}
                url={canonicalUrl}
              />
            </div>

            {/* Clean 16:9 Discover Hero Photograph with Visual Semantics */}
            <figure className="mt-7">
              <BlogCoverArt
                theme={article.coverTheme}
                category={article.category}
                title={article.title}
                coverImage={article.coverImage}
                coverAlt={article.coverAlt}
                size="hero"
                priority
              />
              <figcaption className="mt-2 text-xs text-muted-foreground">
                {article.coverAlt || `${article.title} — ${article.category} playbook for Indian sports turf owners.`}
              </figcaption>
            </figure>
          </header>

          {/* 2-Column Editorial Reading Grid */}
          <div className="mt-10 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-12">
            {/* Desktop Sticky Table of Contents */}
            <aside className="hidden lg:sticky lg:top-24 lg:block">
              <TableOfContents items={tocItems} variant="sidebar" />
              <div className="mt-4 rounded-2xl border border-border bg-card p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  0% Commission
                </p>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  Get your turf website, live slot holds, and direct UPI desk live in 2-3 hours.
                </p>
                <Link
                  href="/owner/signup"
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Start your turf site
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </aside>

            {/* Right Column: Main Prose */}
            <div className="min-w-0 max-w-3xl">
              {/* Quick Answer / Key Takeaway Box (AEO target) */}
              <section
                aria-label="Quick Answer and Key Takeaway"
                className="rounded-2xl border border-primary/25 bg-primary/[0.07] p-5 sm:p-7"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
                  <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden />
                  Quick Answer / Key Takeaway
                </div>
                <p className="mt-3 text-[0.98rem] font-medium leading-7 text-foreground sm:text-base sm:leading-7">
                  <InlineMarkdown text={article.keyTakeaway} />
                </p>
                {article.takeaways.length > 0 ? (
                  <ul className="mt-4 space-y-2.5 border-t border-primary/20 pt-4 text-sm leading-6 text-foreground">
                    {article.takeaways.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <Check
                          className="mt-1 size-4 shrink-0 text-primary"
                          aria-hidden
                        />
                        <span>
                          <InlineMarkdown text={point} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>

              {/* Mobile Collapsible Table of Contents */}
              <div className="mt-6 lg:hidden">
                <TableOfContents items={tocItems} variant="mobile" />
              </div>

              {/* Article Sections */}
              <div className="mt-10 space-y-12">
                {resolvedSections.map((section) => (
                  <section
                    key={section.resolvedId}
                    aria-labelledby={section.resolvedId}
                  >
                    <h2
                      id={section.resolvedId}
                      className="scroll-mt-24 font-display text-2xl font-bold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.75rem]"
                    >
                      {section.heading}
                    </h2>

                    <div className="mt-4 space-y-4 text-[0.98rem] leading-[1.8] text-foreground/85 sm:text-[1.05rem]">
                      {section.paragraphs.map((paragraph, pIdx) => (
                        <p key={`${section.resolvedId}-p-${pIdx}`}>
                          <InlineMarkdown text={paragraph} />
                        </p>
                      ))}
                    </div>

                    {/* Numbered Step-by-Step Guide Cards */}
                    {section.steps && section.steps.length > 0 ? (
                      <ol className="mt-6 space-y-3.5">
                        {section.steps.map((step, sIdx) => (
                          <li
                            key={`${section.resolvedId}-step-${sIdx}`}
                            className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                          >
                            <div className="flex items-start gap-4">
                              <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-primary px-3 text-xs font-bold tabular-nums text-primary-foreground">
                                Step {sIdx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <h3 className="font-display text-base font-bold leading-snug text-foreground sm:text-lg">
                                  <InlineMarkdown text={step.title} />
                                </h3>
                                <p className="mt-1.5 text-sm leading-7 text-muted-foreground sm:text-[0.96rem]">
                                  <InlineMarkdown text={step.detail} />
                                </p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : null}

                    {/* Responsive Data Table */}
                    {section.table &&
                    section.table.headers.length > 0 &&
                    section.table.rows.length > 0 ? (
                      <figure className="mt-6">
                        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                            {section.table.caption ? (
                              <caption className="border-b border-border bg-secondary/50 px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                                {section.table.caption}
                              </caption>
                            ) : null}
                            <thead>
                              <tr className="border-b border-border bg-primary/10">
                                {section.table.headers.map((header, hIdx) => (
                                  <th
                                    key={`${section.resolvedId}-th-${hIdx}`}
                                    scope="col"
                                    className="px-4 py-3 text-xs font-bold uppercase tracking-[0.06em] text-primary"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {section.table.rows.map((row, rIdx) => (
                                <tr
                                  key={`${section.resolvedId}-tr-${rIdx}`}
                                  className={
                                    rIdx % 2 === 1 ? 'bg-secondary/35' : 'bg-card'
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${section.resolvedId}-td-${rIdx}-${cIdx}`}
                                      className={`px-4 py-3.5 align-top leading-6 tabular-nums ${
                                        cIdx === 0
                                          ? 'font-semibold text-foreground'
                                          : 'text-muted-foreground'
                                      }`}
                                    >
                                      <InlineMarkdown text={cell} />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </figure>
                    ) : null}

                    {/* Callout Block (tip / math / copyable template) */}
                    {section.callout ? (
                      <div className="mt-6">
                        {section.callout.variant === 'template' ? (
                          <CopyableCallout
                            title={section.callout.title}
                            body={section.callout.body}
                          />
                        ) : section.callout.variant === 'math' ? (
                          <div className="rounded-2xl border border-border border-l-4 border-l-primary bg-card p-5 sm:p-6">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
                              <Calculator className="size-4 shrink-0" aria-hidden />
                              <span>{section.callout.title}</span>
                            </div>
                            <p className="mt-3 whitespace-pre-line text-sm leading-7 tabular-nums text-foreground sm:text-[0.96rem]">
                              <InlineMarkdown text={section.callout.body} />
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-primary/25 bg-primary/[0.07] p-5 sm:p-6">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
                              <Lightbulb className="size-4 shrink-0" aria-hidden />
                              <span>{section.callout.title}</span>
                            </div>
                            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-foreground sm:text-[0.96rem]">
                              <InlineMarkdown text={section.callout.body} />
                            </p>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Bullets */}
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-5 text-sm leading-7 text-foreground sm:p-6 sm:text-[0.96rem]">
                        {section.bullets.map((bullet, bIdx) => (
                          <li
                            key={`${section.resolvedId}-b-${bIdx}`}
                            className="flex gap-3"
                          >
                            <Check
                              className="mt-1.5 size-4 shrink-0 text-primary"
                              aria-hidden
                            />
                            <span>
                              <InlineMarkdown text={bullet} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                ))}
              </div>

              {/* FAQ Accordion (first item open by default) */}
              {article.faqs.length > 0 ? (
                <section
                  id="article-faq"
                  className="mt-14 scroll-mt-24 border-t border-border pt-10"
                  aria-labelledby="article-faq-heading"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Quick answers
                  </p>
                  <h2
                    id="article-faq-heading"
                    className="mt-1.5 font-display text-2xl font-bold tracking-[-0.025em] text-foreground"
                  >
                    {seoTitle}: quick questions
                  </h2>
                  <div className="mt-5 space-y-3">
                    {article.faqs.map((faq, idx) => (
                      <details
                        key={faq.question}
                        open={idx === 0}
                        className="group rounded-2xl border border-border bg-card px-5 py-4 transition-colors open:border-primary/40"
                      >
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground sm:text-base">
                          <span>{faq.question}</span>
                          <ChevronDown
                            className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                            aria-hidden
                          />
                        </summary>
                        <p className="mt-2.5 pb-1 text-sm leading-7 text-muted-foreground sm:text-[0.95rem]">
                          <InlineMarkdown text={faq.answer} />
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* About the Author E-E-A-T Bio Card */}
              <section
                aria-label="About the author"
                className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-7"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <Link
                    href={`/authors/${authorSlug}`}
                    aria-label={`View profile for ${authorName}`}
                    className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-lg font-bold text-primary-foreground"
                  >
                    BT
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                      About the author
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-foreground">
                      <Link
                        href={`/authors/${authorSlug}`}
                        className="hover:text-primary"
                      >
                        {authorName}
                      </Link>
                    </p>
                    <p className="text-xs font-semibold text-muted-foreground">
                      {authorRole}, {SITE_CONFIG.brandName} ({SITE_CONFIG.brandDomain})
                    </p>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                      The BookTurfly product and editorial team works directly with Indian box cricket, football, badminton, and pickleball venue operators on 0% commission direct booking sites, Postgres slot-hold calendars, venue-scoped UPI settlement, and local Google Maps growth.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link
                        href={`/authors/${authorSlug}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                      >
                        View author profile &amp; all playbooks
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              {/* Closing Stadium Navy CTA */}
              <section
                aria-label="Get started with BookTurfly"
                className="mt-10 rounded-3xl bg-[#0F172A] p-6 text-white sm:p-8"
              >
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                  0% booking commission - 0%-commission flat
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold leading-snug tracking-[-0.02em] text-white sm:text-[1.75rem]">
                  Put{' '}
                  <span className="font-serif font-normal italic text-[#86EFAC]">
                    {seoTitle}
                  </span>{' '}
                  into practice.
                </h2>
                <p className="mt-2.5 text-sm leading-6 text-slate-300">
                  Launch your branded booking link, live slot calendar, 5-minute UPI holds, and walk-in caretaker desk in 2-3 hours.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/owner/signup"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    Get my turf online
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <Link
                    href="/#live-preview"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Preview my turf site
                  </Link>
                </div>

                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 border-t border-white/15 pt-4 text-xs font-medium text-slate-300">
                  <Link
                    href="/turf-booking-software"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Turf Booking Software Overview
                  </Link>
                  <Link
                    href="/tools"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Free Owner Tools
                  </Link>
                  {article.ctaHref !== '/owner/signup' &&
                  article.ctaHref !== '/tools' &&
                  article.ctaHref !== '/#live-preview' &&
                  article.ctaHref !== '/turf-booking-software' ? (
                    <Link
                      href={article.ctaHref}
                      className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                    >
                      {article.ctaLabel}
                    </Link>
                  ) : null}
                  <Link
                    href="/compare/commission-vs-flat-fee"
                    className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                  >
                    Commission vs Flat Fee Math
                  </Link>
                </div>
              </section>

              {/* Topical Content Cluster Hub Links */}
              <nav
                aria-label="Topical SEO hubs"
                className="mt-10 rounded-2xl border border-border bg-muted/25 p-5"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                  Explore BookTurfly topical hubs
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { href: '/turf-booking-software', label: 'Turf Booking Software (24 Cities)' },
                    { href: '/box-cricket-booking-software', label: 'Box Cricket Software' },
                    { href: '/compare/commission-vs-flat-fee', label: 'Commission vs Flat Fee' },
                    { href: '/vs/playo', label: 'BookTurfly vs Playo' },
                    { href: '/vs/hudle', label: 'BookTurfly vs Hudle' },
                    { href: '/tools', label: 'Free Owner Tools' },
                  ].map((hub) => (
                    <Link
                      key={hub.href}
                      href={hub.href}
                      className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
                    >
                      {hub.label}
                    </Link>
                  ))}
                </div>
              </nav>

              {/* Related Guides Grid */}
              {related.length > 0 ? (
                <section
                  className="mt-14 border-t border-border pt-10"
                  aria-labelledby="related-guides-heading"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2
                      id="related-guides-heading"
                      className="font-display text-xl font-bold text-foreground sm:text-2xl"
                    >
                      Related playbooks for {seoTitle}
                    </h2>
                    <Link
                      href="/blog"
                      className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      View all {BLOG_ARTICLES.length} playbooks
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    {related.map((entry) => (
                      <Link
                        key={entry.slug}
                        href={`/blog/${entry.slug}`}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/40"
                      >
                        <BlogCoverArt
                          theme={entry.coverTheme}
                          category={entry.category}
                          title={entry.title}
                          coverImage={entry.coverImage}
                          coverAlt={entry.coverAlt}
                          trendTag={entry.trendTag}
                          size="card"
                        />
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">
                                {entry.category}
                              </span>
                              <span className="tabular-nums">
                                {entry.readMinutes} min read
                              </span>
                            </div>
                            <h3 className="mt-3 font-display text-base font-bold leading-snug text-foreground group-hover:text-primary">
                              {entry.title}
                            </h3>
                          </div>
                          <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary">
                            Read playbook
                            <ArrowRight className="size-3.5" aria-hidden />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
