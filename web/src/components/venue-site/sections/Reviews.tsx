import { BadgeCheck, Star } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import type { VenueSectionContext } from '../section-props';
import { cleanSectionText } from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading, SectionNote } from '../section-skeleton';

function Stars({ rating, className }: { rating: number; className?: string }) {
  const safeRating = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span
      role="img"
      aria-label={`${safeRating} out of 5`}
      className={`inline-flex items-center gap-0.5 ${className ?? ''}`}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={
            index < safeRating
              ? 'size-3.5 fill-primary text-primary'
              : 'size-3.5 text-muted-foreground/30'
          }
          aria-hidden
        />
      ))}
    </span>
  );
}

export function ReviewsSection({ venue, reviews }: VenueSectionContext) {
  const latest = BRAND_CONFIG.showPublicRatings ? reviews.slice(0, 6) : [];

  return (
    <section
      id="reviews"
      aria-labelledby="venue-site-reviews"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-reviews"
          eyebrow="Players"
          title="Reviews"
          description="Feedback from players. Reviews appear after a completed booking."
          action={
            BRAND_CONFIG.showPublicRatings && venue.reviewCount > 0 ? (
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground">
                <Star className="size-4 fill-lime-400 text-lime-400" aria-hidden />
                {Number(venue.rating).toFixed(1)}
                <span className="text-xs font-medium text-muted-foreground">
                  ({venue.reviewCount})
                </span>
              </span>
            ) : null
          }
        />

        {latest.length === 0 ? (
          <SectionEmptyState
            icon={<Star className="size-5" aria-hidden />}
            title={venue.reviewCount === 0 ? 'No reviews yet' : 'Reviews are not available here'}
            description={
              venue.reviewCount === 0
                ? 'Reviews appear after players complete a booking at this venue.'
                : 'This venue has reviews, but they did not load. Check again later.'
            }
          />
        ) : (
          <>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {latest.map((review) => {
                const name = cleanSectionText(review.customerName) ?? 'Guest';
                const comment = cleanSectionText(review.comment);
                const reply = cleanSectionText(review.ownerReply);
                return (
                  <li
                    key={review.id}
                    className="flex flex-col rounded-2xl border border-border bg-card p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                          {name.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDate(review.createdAt)}
                          </p>
                        </div>
                      </div>
                      {BRAND_CONFIG.showPublicRatings ? (
                        <Stars rating={review.rating} className="shrink-0" />
                      ) : null}
                    </div>

                    {review.verifiedBooking ? (
                      <Badge variant="secondary" className="mt-3 self-start">
                        <BadgeCheck className="size-3" aria-hidden />
                        Verified booking
                      </Badge>
                    ) : null}

                    {comment ? (
                      <p className="mt-3 text-sm leading-6 text-muted-foreground">{comment}</p>
                    ) : null}

                    {reply ? (
                      <div className="mt-4 border-l-2 border-primary/40 pl-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                          Reply from the venue
                        </p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">{reply}</p>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {venue.reviewCount > latest.length ? (
              <SectionNote>
                Showing the latest {latest.length} of {venue.reviewCount} reviews.
              </SectionNote>
            ) : null}
          </>
        )}
      </SectionContainer>
    </section>
  );
}
