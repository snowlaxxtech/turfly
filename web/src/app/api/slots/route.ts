import { NextResponse } from 'next/server';
import { getPublicDayAvailability } from '@/lib/booking/availability';
import { rateLimitAsync, clientKey } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const rl = await rateLimitAsync(clientKey(req, 'slots'), 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: 'Too many requests. Retry shortly.' }, { status: 429 });

  const url = new URL(req.url);
  const slug = url.searchParams.get('slug');
  const courtId = url.searchParams.get('court_id');
  const date = url.searchParams.get('date');
  if (!slug || !courtId || !date) {
    return NextResponse.json({ error: 'Missing slug, court_id or date' }, { status: 400 });
  }

  const result = await getPublicDayAvailability(slug, courtId, date);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return NextResponse.json(
    {
      slots: result.slots,
      timezone: result.timezone,
      starting_price_paise: result.startingPricePaise,
      server_time: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'public, max-age=20, stale-while-revalidate=30' } }
  );
}
