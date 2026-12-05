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
import { getGuardContext } from '@/lib/auth/guards';
import {
  BLOG_ARTICLES,
  getBlogArticle,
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

  return {
    title: article.title,
    description: article.description || article.excerpt,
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
      title: article.title,
      description: article.excerpt,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.category,
      authors: [authorName],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 675,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.excerpt,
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

  const ctx = await getGuardContext();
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

  const breadcrumbs = buildBreadcrumbJsonLd(appUrl, [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    {
      name: article.category,
      path: `/blog?category=${encodeURIComponent(article.category)}`,
    },
    { name: article.title, path: `/blog/${article.slug}` },
  ]);

  const blogPostingJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt,
    image: [coverImageUrl, ogImageUrl],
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
    author: {
      '@type': 'Person',
      name: authorName,
      jobTitle: authorRole,
      url: authorUrl,
    },
    publisher: {
      '@type': 'Organization',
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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#151817]">
      <ArticleReadingProgress />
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
              className="flex flex-wrap items-center gap-1 text-xs font-medium text-[#525C57]"
            >
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-[#14533C]"
              >
                Home
              </Link>
              <ChevronRight className="size-3.5 shrink-0 text-[#99A19C]" aria-hidden />
              <Link
                href="/blog"
                className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-[#14533C]"
              >
                Blog
              </Link>
              <ChevronRight className="size-3.5 shrink-0 text-[#99A19C]" aria-hidden />
              <Link
                href={`/blog?category=${encodeURIComponent(article.category)}`}
                className="inline-flex min-h-11 items-center rounded-md px-1 font-semibold text-[#14533C] hover:underline"
              >
                {article.category}
              </Link>
            </nav>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href={`/blog?category=${encodeURIComponent(article.category)}`}
                className="inline-flex min-h-9 items-center rounded-full border border-[#CFE0D6] bg-[#EEF4F0] px-3.5 text-xs font-bold text-[#14533C] transition-colors hover:border-[#14533C]/40"
              >
                {article.category}
              </Link>
              {article.trendTag ? (
                <span className="inline-flex min-h-9 items-center rounded-full border border-[#E4DFD5] bg-white px-3.5 text-xs font-semibold text-[#525C57]">
                  {article.trendTag}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#151817] sm:text-4xl lg:text-[2.75rem]">
              {article.title}
            </h1>

            <p className="mt-4 text-base leading-7 text-[#525C57] sm:text-lg sm:leading-8">
              {article.excerpt}
            </p>

            {/* Author Byline + Date + Share Bar */}
            <div className="mt-6 flex flex-col gap-4 border-y border-[#E4DFD5] py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/authors/${authorSlug}`}
                  className="group inline-flex min-h-11 items-center gap-3"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#14533C] text-xs font-bold tracking-wide text-[#F7F5F0]">
                    BT
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="text-sm font-bold text-[#151817] group-hover:text-[#14533C]">
                      {authorName}
                    </span>
                    <span className="text-xs text-[#525C57]">{authorRole}</span>
                  </span>
                </Link>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#525C57]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-[#14533C]" aria-hidden />
                    Updated{' '}
                    <time dateTime={article.updatedAt}>
                      {formatEditorialDate(article.updatedAt)}
                    </time>
                  </span>
                  <span aria-hidden="true" className="text-[#C8C1B4]">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock3 className="size-3.5 text-[#14533C]" aria-hidden />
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

            {/* Clean 16:9 Discover Hero Photograph */}
            <div className="mt-7">
              <BlogCoverArt
                theme={article.coverTheme}
                category={article.category}
                title={article.title}
                coverImage={article.coverImage}
                coverAlt={article.coverAlt}
                size="hero"
                priority
              />
            </div>
          </header>

          {/* 2-Column Editorial Reading Grid */}
          <div className="mt-10 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-12">
            {/* Desktop Sticky Table of Contents */}
            <aside className="hidden lg:sticky lg:top-24 lg:block">
              <TableOfContents items={tocItems} variant="sidebar" />
              <div className="mt-4 rounded-2xl border border-[#E4DFD5] bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#14533C]">
                  0% Commission
                </p>
                <p className="mt-1.5 text-xs leading-5 text-[#525C57]">
                  Get your turf website, live slot holds, and direct UPI desk live in 48 hours.
                </p>
                <Link
                  href="/owner/signup"
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#14533C] px-3 text-xs font-bold text-white transition-colors hover:bg-[#0F412F]"
                >
                  Start your turf site
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </aside>

            {/* Right Column: Main Prose */}
            <div className="min-w-0 max-w-3xl">
              {/* Warm Sage Quick Answer / Key Takeaway Box (AEO target) */}
              <section
                aria-label="Quick Answer and Key Takeaway"
                className="rounded-2xl border border-[#CFE0D6] bg-[#EEF4F0] p-5 sm:p-7"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                  <Lightbulb className="size-4 shrink-0 text-[#14533C]" aria-hidden />
                  Quick Answer / Key Takeaway
                </div>
                <p className="mt-3 text-[0.98rem] font-medium leading-7 text-[#151817] sm:text-base sm:leading-7">
                  <InlineMarkdown text={article.keyTakeaway} />
                </p>
                {article.takeaways.length > 0 ? (
                  <ul className="mt-4 space-y-2.5 border-t border-[#CFE0D6] pt-4 text-sm leading-6 text-[#151817]">
                    {article.takeaways.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <Check
                          className="mt-1 size-4 shrink-0 text-[#14533C]"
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
                      className="scroll-mt-24 font-display text-2xl font-bold leading-snug tracking-[-0.025em] text-[#151817] sm:text-[1.75rem]"
                    >
                      {section.heading}
                    </h2>

                    <div className="mt-4 space-y-4 text-[0.98rem] leading-[1.8] text-[#2C3330] sm:text-[1.05rem]">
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
                            className="rounded-2xl border border-[#E4DFD5] bg-white p-5 sm:p-6"
                          >
                            <div className="flex items-start gap-4">
                              <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-[#14533C] px-3 text-xs font-bold tabular-nums text-white">
                                Step {sIdx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <h3 className="font-display text-base font-bold leading-snug text-[#151817] sm:text-lg">
                                  <InlineMarkdown text={step.title} />
                                </h3>
                                <p className="mt-1.5 text-sm leading-7 text-[#525C57] sm:text-[0.96rem]">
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
                        <div className="overflow-x-auto rounded-2xl border border-[#E4DFD5] bg-white">
                          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                            {section.table.caption ? (
                              <caption className="border-b border-[#EFEBE2] bg-[#FAF8F4] px-4 py-3 text-left text-xs font-semibold text-[#525C57]">
                                {section.table.caption}
                              </caption>
                            ) : null}
                            <thead>
                              <tr className="border-b border-[#E4DFD5] bg-[#EEF4F0]">
                                {section.table.headers.map((header, hIdx) => (
                                  <th
                                    key={`${section.resolvedId}-th-${hIdx}`}
                                    scope="col"
                                    className="px-4 py-3 text-xs font-bold uppercase tracking-[0.06em] text-[#14533C]"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFEBE2]">
                              {section.table.rows.map((row, rIdx) => (
                                <tr
                                  key={`${section.resolvedId}-tr-${rIdx}`}
                                  className={
                                    rIdx % 2 === 1 ? 'bg-[#FAF8F4]/70' : 'bg-white'
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${section.resolvedId}-td-${rIdx}-${cIdx}`}
                                      className={`px-4 py-3.5 align-top leading-6 tabular-nums ${
                                        cIdx === 0
                                          ? 'font-semibold text-[#151817]'
                                          : 'text-[#525C57]'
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
                          <div className="rounded-2xl border border-[#E4DFD5] border-l-4 border-l-[#14533C] bg-white p-5 sm:p-6">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                              <Calculator className="size-4 shrink-0" aria-hidden />
                              <span>{section.callout.title}</span>
                            </div>
                            <p className="mt-3 text-sm leading-7 text-[#151817] tabular-nums whitespace-pre-line sm:text-[0.96rem]">
                              <InlineMarkdown text={section.callout.body} />
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-[#CFE0D6] bg-[#EEF4F0] p-5 sm:p-6">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                              <Lightbulb className="size-4 shrink-0" aria-hidden />
                              <span>{section.callout.title}</span>
                            </div>
                            <p className="mt-3 text-sm leading-7 text-[#151817] whitespace-pre-line sm:text-[0.96rem]">
                              <InlineMarkdown text={section.callout.body} />
                            </p>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Bullets */}
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="mt-5 space-y-3 rounded-2xl border border-[#E4DFD5] bg-white p-5 text-sm leading-7 text-[#151817] sm:p-6 sm:text-[0.96rem]">
                        {section.bullets.map((bullet, bIdx) => (
                          <li
                            key={`${section.resolvedId}-b-${bIdx}`}
                            className="flex gap-3"
                          >
                            <Check
                              className="mt-1.5 size-4 shrink-0 text-[#14533C]"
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
                  className="mt-14 scroll-mt-24 border-t border-[#E4DFD5] pt-10"
                  aria-labelledby="article-faq-heading"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                    Quick answers
                  </p>
                  <h2
                    id="article-faq-heading"
                    className="mt-1.5 font-display text-2xl font-bold tracking-[-0.025em] text-[#151817]"
                  >
                    Frequently asked questions
                  </h2>
                  <div className="mt-5 space-y-3">
                    {article.faqs.map((faq, idx) => (
                      <details
                        key={faq.question}
                        open={idx === 0}
                        className="group rounded-2xl border border-[#E4DFD5] bg-white px-5 py-4 transition-colors open:border-[#14533C]/40"
                      >
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#151817] sm:text-base">
                          <span>{faq.question}</span>
                          <ChevronDown
                            className="size-4 shrink-0 text-[#525C57] transition-transform duration-200 group-open:rotate-180"
                            aria-hidden
                          />
                        </summary>
                        <p className="mt-2.5 pb-1 text-sm leading-7 text-[#525C57] sm:text-[0.95rem]">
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
                className="mt-12 rounded-2xl border border-[#E4DFD5] bg-white p-6 sm:p-7"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <Link
                    href={`/authors/${authorSlug}`}
                    aria-label={`View profile for ${authorName}`}
                    className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#14533C] font-display text-lg font-bold text-[#F7F5F0]"
                  >
                    BT
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#14533C]">
                      About the author
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-[#151817]">
                      <Link
                        href={`/authors/${authorSlug}`}
                        className="hover:text-[#14533C]"
                      >
                        {authorName}
                      </Link>
                    </h2>
                    <p className="text-xs font-semibold text-[#525C57]">
                      {authorRole}, {SITE_CONFIG.brandName} ({SITE_CONFIG.brandDomain})
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[#525C57]">
                      The BookTurfly product and editorial team works directly with Indian box cricket, football, badminton, and pickleball venue operators on 0% commission direct booking sites, Postgres slot-hold calendars, venue-scoped UPI settlement, and local Google Maps growth.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link
                        href={`/authors/${authorSlug}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-[#14533C] hover:underline"
                      >
                        View author profile &amp; all playbooks
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              {/* Closing Deep Turf Green CTA */}
              <section
                aria-label="Get started with BookTurfly"
                className="mt-10 rounded-3xl bg-[#14533C] p-6 text-[#F7F5F0] sm:p-8"
              >
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#CFE0D6]">
                  0% booking commission - ₹1,499/month flat
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold leading-snug tracking-[-0.02em] text-white sm:text-[1.75rem]">
                  Put this playbook to work on your{' '}
                  <span className="font-serif font-normal italic text-[#DDF0E4]">
                    own turf website.
                  </span>
                </h2>
                <p className="mt-2.5 text-sm leading-6 text-[#F7F5F0]/85">
                  Launch your branded booking link, live slot calendar, 10-minute UPI holds, and walk-in caretaker desk in 48 hours.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/owner/signup"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#14533C] transition-colors hover:bg-[#F7F5F0]"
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

                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 border-t border-white/15 pt-4 text-xs font-medium text-[#F7F5F0]/85">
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

              {/* Related Guides Grid */}
              {related.length > 0 ? (
                <section
                  className="mt-14 border-t border-[#E4DFD5] pt-10"
                  aria-labelledby="related-guides-heading"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2
                      id="related-guides-heading"
                      className="font-display text-xl font-bold text-[#151817] sm:text-2xl"
                    >
                      Related playbooks for turf owners
                    </h2>
                    <Link
                      href="/blog"
                      className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-[#14533C] hover:underline"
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
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white transition-colors hover:border-[#14533C]/40"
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
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#525C57]">
                              <span className="rounded-full bg-[#EEF4F0] px-2.5 py-0.5 text-[#14533C]">
                                {entry.category}
                              </span>
                              <span className="tabular-nums">
                                {entry.readMinutes} min read
                              </span>
                            </div>
                            <h3 className="mt-3 font-display text-base font-bold leading-snug text-[#151817] group-hover:text-[#14533C]">
                              {entry.title}
                            </h3>
                          </div>
                          <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#14533C]">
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
