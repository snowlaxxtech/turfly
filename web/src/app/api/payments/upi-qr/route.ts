import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { rateLimitAsync, clientKey } from '@/lib/ratelimit';
import {
  createDynamicUpiQr,
  upiQrPaymentsEnabled,
  UpiQrError,
} from '@/lib/payments/upi-qr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  booking_id: z.string().uuid(),
  lookup_token: z.string().min(32).max(128).optional(),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'upi-qr'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many QR requests. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } }
    );
  }

  if (!upiQrPaymentsEnabled()) {
    return NextResponse.json({ error: 'Online payments are not enabled.' }, { status: 501 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid QR request.' }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const supabase = await supabaseServerActionClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  try {
    const result = await createDynamicUpiQr({
      bookingId: body.booking_id,
      lookupToken: body.lookup_token || null,
      userId,
    });
    return NextResponse.json({
      ok: true,
      payment: {
        id: result.paymentId,
        provider: 'upi_qr',
        reference: result.reference,
        amount_paise: result.amountPaise,
        currency: result.currency,
        upi_uri: result.upiUri,
        payee_name: result.payeeName,
        expires_at: result.expiresAt,
        status: result.status,
      },
    });
  } catch (error) {
    if (error instanceof UpiQrError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: 'Could not create a UPI QR.' }, { status: 502 });
  }
}
