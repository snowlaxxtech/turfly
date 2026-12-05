import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicDayAvailability } from '@/lib/booking/availability';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  publicErrorResponse,
  zodIssues,
  type PublicErrorCode,
} from '@/lib/security/public-error';

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  court_id: z.string().uuid(),
});

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const limited = await rateLimitAsync(clientKey(req, 'availability'), 120, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const { slug } = await ctx.params;
  const parsed = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_query',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const result = await getPublicDayAvailability(slug, parsed.data.court_id, parsed.data.date);
  if (!result.ok) {
    const code: PublicErrorCode =
      result.status === 404 ? 'not_found' : result.status === 400 ? 'invalid_query' : 'service_unavailable';
    return publicErrorResponse(req, { code, status: result.status });
  }
  return NextResponse.json({ data: { slots: result.slots, timezone: result.timezone }, error: null });
}
