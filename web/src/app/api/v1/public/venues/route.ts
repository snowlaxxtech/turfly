import { NextResponse } from 'next/server';
import { z } from 'zod';
import { listPublicVenues } from '@/lib/supabase/queries';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

const querySchema = z.object({
  city: z.string().max(80).optional(),
  locality: z.string().max(80).optional(),
  sport: z.string().max(40).optional(),
  q: z.string().max(120).optional(),
  price_min: z.coerce.number().min(0).max(1_000_000).optional(),
  price_max: z.coerce.number().min(0).max(1_000_000).optional(),
  rating_min: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest']).optional(),
  cursor: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_public_venues'), 120, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_query',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }
  const f = parsed.data;
  let venues;
  try {
    venues = await listPublicVenues({
      city: f.city,
      sport: f.sport,
      q: f.q || f.locality,
      minPrice: f.price_min ? Math.round(f.price_min * 100) : undefined,
      maxPrice: f.price_max ? Math.round(f.price_max * 100) : undefined,
      minRating: f.rating_min,
      sort: f.cursor ? 'newest' : f.sort,
      limit: f.limit,
      cursor: f.cursor,
    });
  } catch {
    logServerFailure(req, 'v1_public_venues_failed');
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }

  const last = venues[venues.length - 1] as any;
  return NextResponse.json(
    {
      data: venues,
      error: null,
      meta: { count: venues.length, next_cursor: venues.length === f.limit ? last?.created_at ?? null : null },
    },
    { headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' } }
  );
}
