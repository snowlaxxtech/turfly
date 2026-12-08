import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const payloadSchema = z.object({
  venue_slug: z.string().trim().min(2).max(100),
  source: z.enum(['playo', 'hudle', 'district_play', 'turftown', 'other']).default('other'),
  external_ref: z.string().trim().min(2).max(120),
  court_id: z.string().uuid().optional(),
  court_name: z.string().trim().max(100).optional(),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
  note: z.string().trim().max(200).optional(),
});

function safeTokenEquals(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Tier-1 Zero-ToS-Risk Inbound Aggregator Sync Webhook.
 *
 * Venue owners configure an automatic Gmail/SMS forwarding rule (e.g. Cloudflare Email
 * Worker / Make / Zapier) that parses Playo or Hudle booking alert emails and POSTs
 * normalized slot timing here using the venue's private `x-aggregator-sync-token`.
 * BookTurfly immediately blocks that slot in Postgres (`closures`) so online direct
 * captains never collide with an aggregator slot.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimitAsync(clientKey(request, 'aggregator_sync'), 60, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Rate limit exceeded.' },
      { status: 429, headers: retryAfterHeaders(limit) }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 503 });
  }

  const providedToken = (request.headers.get('x-aggregator-sync-token') || '').trim();
  if (providedToken.length < 16) {
    return NextResponse.json({ error: 'Missing or invalid sync token.' }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = payloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid aggregator sync payload.', issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 }
    );
  }

  const { venue_slug, source, external_ref, court_id, court_name, starts_at, ends_at, note } =
    parsed.data;

  if (Date.parse(ends_at) <= Date.parse(starts_at)) {
    return NextResponse.json({ error: 'ends_at must be after starts_at.' }, { status: 400 });
  }

  const admin = supabaseAdminClient();
  const { data: venue, error: venueErr } = await admin
    .from('venues')
    .select('id, name, aggregator_sync_token')
    .eq('slug', venue_slug.toLowerCase())
    .maybeSingle();

  if (venueErr || !venue) {
    return NextResponse.json({ error: 'Venue not found.' }, { status: 404 });
  }

  const storedToken =
    typeof (venue as { aggregator_sync_token?: unknown }).aggregator_sync_token === 'string'
      ? ((venue as { aggregator_sync_token: string }).aggregator_sync_token || '').trim()
      : '';

  if (!storedToken || !safeTokenEquals(storedToken, providedToken)) {
    return NextResponse.json({ error: 'Invalid sync token.' }, { status: 401 });
  }

  // Resolve target court (by exact UUID or case-insensitive name match; falls back to first active court).
  const { data: courts } = await admin
    .from('courts')
    .select('id, name')
    .eq('venue_id', venue.id)
    .eq('is_active', true)
    .order('name');

  const courtList = (courts || []) as Array<{ id: string; name: string }>;
  const targetCourt =
    (court_id && courtList.find((c) => c.id === court_id)) ||
    (court_name &&
      courtList.find((c) => c.name.toLowerCase() === court_name.toLowerCase())) ||
    courtList[0] ||
    null;

  if (!targetCourt) {
    return NextResponse.json({ error: 'No active court found for this venue.' }, { status: 404 });
  }

  const reasonTag = `Aggregator sync (${source.toUpperCase()} #${external_ref})${note ? ` - ${note}` : ''}`.slice(
    0,
    240
  );

  // Idempotency: avoid duplicating the exact same external_ref block.
  const { data: existing } = await admin
    .from('closures')
    .select('id')
    .eq('venue_id', venue.id)
    .eq('court_id', targetCourt.id)
    .eq('starts_at', starts_at)
    .eq('ends_at', ends_at)
    .maybeSingle();

  if (existing?.id) {
    return NextResponse.json({
      ok: true,
      idempotent: true,
      closure_id: existing.id,
      court_id: targetCourt.id,
    });
  }

  const { data: created, error: insertErr } = await admin
    .from('closures')
    .insert({
      venue_id: venue.id,
      court_id: targetCourt.id,
      starts_at,
      ends_at,
      reason: reasonTag,
    })
    .select('id')
    .single();

  if (insertErr) {
    return NextResponse.json(
      { error: 'Could not block slot in calendar. Check timing overlap or schema.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      idempotent: false,
      closure_id: created.id,
      court_id: targetCourt.id,
      court_name: targetCourt.name,
      source,
    },
    { status: 201 }
  );
}
