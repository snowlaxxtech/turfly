import { NextResponse } from 'next/server';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { publicErrorResponse } from '@/lib/security/public-error';

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_public_venue'), 120, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const { slug } = await ctx.params;
  const program = await getPublicVenueBySlug(slug).catch(() => null);
  if (!program || program.preview) {
    return publicErrorResponse(req, { code: 'not_found', status: 404 });
  }
  const { venue, courts, hours, price_rules, reviews } = program;
  const safeReviews = reviews.map((review) => ({
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    owner_reply: review.owner_reply,
    sport_slug: review.sport_slug,
    verified_booking: review.verified_booking,
    created_at: review.created_at,
    customer_name: review.customer_name.trim().split(/\s+/)[0],
  }));
  return NextResponse.json({
    data: { venue, courts, hours, price_rules, reviews: safeReviews },
    error: null,
  });
}
