import Link from 'next/link';
import { ArrowUpRight, MapPin, ShieldCheck, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { titleCase } from '@/lib/utils';

interface VenueLike {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  rating: number;
  review_count?: number;
  verified?: boolean;
  cover_image?: string;
  sports?: string[];
  starting_price_paise: number;
}

export function VenueCard({
  venue: v,
  compact = false,
  href,
  demo = false,
}: {
  venue: VenueLike;
  compact?: boolean;
  href?: string;
  demo?: boolean;
}) {
  return (
    <Link
      href={href || `/t/${v.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors duration-200 hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div className={`relative overflow-hidden bg-[#10160f] ${compact ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
        {v.cover_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={v.cover_image}
            alt={`${v.name} in ${v.locality}`}
            loading="lazy"
            className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center overflow-hidden bg-[#0f5c3a]">
            <div
              className="absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent 0 55px, #f5f3ec 55px 56px)',
              }}
              aria-hidden
            />
            <span className="relative font-serif text-6xl italic text-white/80">
              {v.name.slice(0, 1)}
            </span>
            <span className="absolute bottom-3 left-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
              Venue preview
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
          {demo ? (
            <span className="rounded-full border border-white/30 bg-black/25 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-white">
              Sample
            </span>
          ) : v.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-white">
              <ShieldCheck className="size-3" aria-hidden />
              Verified
            </span>
          ) : (
            <span />
          )}
          {BRAND_CONFIG.showPublicRatings ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-white">
              <Star className="size-3 fill-[#d7f23a] text-[#d7f23a]" aria-hidden />
              {v.review_count && v.review_count > 0 ? Number(v.rating).toFixed(1) : 'New'}
            </span>
          ) : null}
        </div>

        <span className="absolute bottom-3 left-4 inline-flex items-center gap-1 text-[11px] font-medium text-white/85">
          <MapPin className="size-3" aria-hidden />
          {v.locality}, {v.city}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold leading-tight tracking-[-0.02em] text-foreground transition-colors group-hover:text-primary">
          {v.name}
        </h3>
        <p className="mt-1.5 line-clamp-1 text-xs font-medium text-muted-foreground">
          {(v.sports || []).slice(0, 3).map(titleCase).join(' / ') || 'Multi-sport venue'}
        </p>

        <div className="mt-auto flex items-end justify-between gap-4 pt-5">
          <p className="text-xl font-semibold tabular-nums tracking-[-0.02em] text-foreground">
            {formatPaiseToRupees(v.starting_price_paise)}
            <span className="ml-1 text-[11px] font-medium text-muted-foreground">/ hour</span>
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
            View slots
            <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
