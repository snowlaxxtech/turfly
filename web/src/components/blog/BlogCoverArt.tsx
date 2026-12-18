import type { BlogCategory, BlogCoverTheme } from '@/lib/blog/articles';
import { cn } from '@/lib/utils';

const CATEGORY_COVER_MAP: Record<string, string> = {
  'Revenue & Pricing': '/blog/revenue-pricing-turf.jpg',
  'Local SEO & Maps': '/blog/local-seo-maps-turf.jpg',
  'Social & WhatsApp': '/blog/social-whatsapp-turf.jpg',
  Operations: '/blog/operations-desk-turf.jpg',
  'Brand & Setup': '/blog/brand-setup-turf.jpg',
};

const DEFAULT_COVER_IMAGE = '/blog/revenue-pricing-turf.jpg';

export function resolveBlogCoverImage(
  category: BlogCategory | string,
  coverImage?: string
): string {
  if (coverImage && coverImage.trim().length > 0) {
    return coverImage.trim();
  }
  return CATEGORY_COVER_MAP[category] ?? DEFAULT_COVER_IMAGE;
}

export function resolveBlogCoverAlt(
  title: string,
  category: BlogCategory | string,
  coverAlt?: string
): string {
  const raw =
    coverAlt && coverAlt.trim().length > 0
      ? coverAlt.trim()
      : title && title.trim().length > 0
        ? `${title.trim()} - BookTurfly`
        : `BookTurfly ${category} guide`;
  if (raw.length <= 92) return raw;
  const trimmed = raw.slice(0, 89);
  const lastSpace = trimmed.lastIndexOf(' ');
  return (lastSpace > 45 ? trimmed.slice(0, lastSpace) : trimmed).trim();
}

export interface BlogCoverArtProps {
  theme?: BlogCoverTheme | string;
  category: BlogCategory | string;
  title: string;
  coverImage?: string;
  coverAlt?: string;
  trendTag?: string;
  size?: 'card' | 'hero';
  priority?: boolean;
  className?: string;
}

export function BlogCoverArt({
  category,
  title,
  coverImage,
  coverAlt,
  trendTag,
  size = 'card',
  priority = false,
  className,
}: BlogCoverArtProps) {
  const src = resolveBlogCoverImage(category, coverImage);
  const alt = resolveBlogCoverAlt(title, category, coverAlt);
  const isHero = size === 'hero';

  return (
    <div
      className={cn(
        'relative aspect-[16/9] w-full overflow-hidden bg-[#EAE5DB]',
        isHero
          ? 'rounded-2xl border border-[#E4DFD5]'
          : 'border-b border-[#E4DFD5]',
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        title={alt}
        width={1080}
        height={603}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        className={cn(
          'h-full w-full object-cover',
          !isHero && 'transition-transform duration-500 ease-out group-hover:scale-[1.03]'
        )}
      />

      {!isHero ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#151817]/40 via-[#151817]/10 to-transparent"
        />
      ) : null}

      {!isHero && trendTag ? (
        <span className="absolute left-3.5 top-3.5 inline-flex items-center rounded-full border border-[#E4DFD5]/90 bg-[#F7F5F0]/95 px-3 py-1 text-[11px] font-bold tracking-[0.02em] text-[#14533C] backdrop-blur-sm">
          {trendTag}
        </span>
      ) : null}
    </div>
  );
}
