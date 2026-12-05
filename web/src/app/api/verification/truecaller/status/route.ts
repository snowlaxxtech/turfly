import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { signOtpProof } from '@/lib/booking/otp-proof';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'truecaller-status'), 90, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const url = new URL(request.url);
  const requestNonce = (url.searchParams.get('requestNonce') || '').trim();
  if (!requestNonce || !/^[A-Za-z0-9_-]{8,64}$/.test(requestNonce)) {
    return NextResponse.json({ error: 'Invalid requestNonce.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const { data: session } = await admin
    .from('phone_verification_sessions')
    .select('status, verified_phone, expires_at')
    .eq('request_nonce', requestNonce)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ status: 'not_found' }, { status: 404 });
  }

  if (session.status === 'pending' && Date.parse(session.expires_at) < Date.now()) {
    return NextResponse.json({ status: 'expired' });
  }

  if (session.status === 'verified' && session.verified_phone) {
    let proof: string | null = null;
    try {
      proof = signOtpProof(session.verified_phone);
    } catch {
      proof = null;
    }
    return NextResponse.json({
      status: 'verified',
      phone: session.verified_phone,
      proof,
    });
  }

  return NextResponse.json({ status: session.status });
}
