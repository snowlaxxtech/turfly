import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimitAsync, clientKey } from '@/lib/ratelimit';
import { lookupTokenMatches } from '@/lib/payments/upi-qr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  booking_id: z.string().uuid(),
  payment_id: z.string().uuid().optional(),
  lookup_token: z.string().min(32).max(128).optional(),
  utr: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{8,35}$/, 'Enter a valid 8-35 character UPI / UTR reference number.'),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'upi-submit-utr'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many attempts. Retry shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration is incomplete.' }, { status: 501 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (err) {
    const message = err instanceof z.ZodError ? err.issues[0]?.message : undefined;
    return NextResponse.json({ error: message || 'Enter a valid UTR reference.' }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const supabase = await supabaseServerActionClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  const admin = supabaseAdminClient();
  const { data: booking, error: bookingError } = await admin
    .from('bookings')
    .select('id, user_id, lookup_token_hash, status')
    .eq('id', body.booking_id)
    .maybeSingle();

  if (bookingError || !booking) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  }

  const row = booking as {
    id: string;
    user_id: string | null;
    lookup_token_hash: string | null;
    status: string;
  };
  const tokenAuthorized =
    typeof body.lookup_token === 'string' && lookupTokenMatches(body.lookup_token, row.lookup_token_hash);
  const userAuthorized = Boolean(userId && row.user_id && userId === row.user_id);
  if (!tokenAuthorized && !userAuthorized) {
    return NextResponse.json({ error: 'Not authorized for this booking.' }, { status: 403 });
  }

  let paymentQuery = admin
    .from('payments')
    .select('id, status, verification_status, raw_event')
    .eq('booking_id', row.id)
    .eq('provider', 'upi_qr');
  if (body.payment_id) {
    paymentQuery = paymentQuery.eq('id', body.payment_id);
  }
  const { data: payment } = await paymentQuery
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: 'No pending UPI payment found for this booking.' }, { status: 404 });
  }

  const pRow = payment as {
    id: string;
    status: string;
    verification_status: string | null;
    raw_event: Record<string, unknown> | null;
  };
  if (pRow.verification_status === 'verified' || pRow.status === 'captured') {
    return NextResponse.json({ ok: true, already_verified: true, utr: body.utr });
  }

  const utr = body.utr.toUpperCase();
  const nextRawEvent = {
    ...(pRow.raw_event && typeof pRow.raw_event === 'object' ? pRow.raw_event : {}),
    player_submitted_utr: utr,
    player_submitted_at: new Date().toISOString(),
  };

  const { error: updateError } = await admin
    .from('payments')
    .update({
      verification_reference: utr,
      raw_event: nextRawEvent,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', pRow.id);

  if (updateError) {
    return NextResponse.json({ error: 'Could not save UTR reference. Try again.' }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    payment_id: pRow.id,
    utr,
    status: 'pending_owner_verification',
  });
}
