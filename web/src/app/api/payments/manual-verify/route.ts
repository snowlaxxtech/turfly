import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { rateLimitAsync, clientKey } from '@/lib/ratelimit';
import {
  verifyUpiPaymentManually,
  ManualVerificationError,
} from '@/lib/payments/manual-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  payment_id: z.string().uuid(),
  reference: z.string().trim().min(6).max(64),
  note: z.string().trim().max(280).optional(),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'manual-upi-verify'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } }
    );
  }

  let supabase;
  try {
    supabase = await supabaseServerActionClient();
  } catch {
    return NextResponse.json({ error: 'Server authentication is not configured.' }, { status: 501 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in to verify a payment.' }, { status: 401 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid verification request.' }, { status: 400 });
  }

  try {
    const result = await verifyUpiPaymentManually(supabase, {
      paymentId: body.payment_id,
      reference: body.reference,
      note: body.note || null,
    });
    return NextResponse.json({ ok: true, verification: result });
  } catch (error) {
    if (error instanceof ManualVerificationError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: 'Could not verify the payment.' }, { status: 502 });
  }
}
