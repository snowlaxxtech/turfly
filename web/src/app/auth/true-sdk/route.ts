import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { fetchTruecallerVerifiedProfile } from '@/lib/verification/truecaller';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET probe: Truecaller Partner Dashboard checks callback URL reachability with GET/HEAD.
 */
export async function GET() {
  return NextResponse.json({ ok: true, provider: 'truecaller' });
}

/**
 * POST /auth/true-sdk
 * Official Truecaller Web SDK server-to-server callback endpoint.
 * Receives { requestId, accessToken, endpoint, status } from Truecaller servers.
 */
export async function POST(request: Request) {
  let body: Record<string, any>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Invalid callback payload.' }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }

  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  const status = typeof body.status === 'string' ? body.status.toLowerCase() : '';
  const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';

  if (!requestId || !/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) {
    return NextResponse.json({ error: 'Invalid requestId.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Database service role not configured.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const { data: session } = await admin
    .from('phone_verification_sessions')
    .select('request_nonce, user_id, status, expires_at')
    .eq('request_nonce', requestId)
    .maybeSingle();

  if (!session) {
    // Unknown nonce: return 200 to avoid retry storms while refusing to store anything.
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (Date.parse(session.expires_at) < Date.now()) {
    await admin
      .from('phone_verification_sessions')
      .update({ status: 'expired' })
      .eq('request_nonce', requestId);
    return NextResponse.json({ ok: true, expired: true });
  }

  // Handle user-rejected / skipped flow cleanly
  if (status === 'user_rejected' || status === 'use_another_number' || (!accessToken && !endpoint)) {
    await admin
      .from('phone_verification_sessions')
      .update({ status: 'rejected' })
      .eq('request_nonce', requestId);
    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  const profile = await fetchTruecallerVerifiedProfile(endpoint, accessToken);
  if (!profile.ok || !profile.phone) {
    await admin
      .from('phone_verification_sessions')
      .update({ status: 'rejected' })
      .eq('request_nonce', requestId);
    return NextResponse.json({ error: 'Could not verify Truecaller profile.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  await admin
    .from('phone_verification_sessions')
    .update({
      status: 'verified',
      verified_phone: profile.phone,
      verified_at: now,
    })
    .eq('request_nonce', requestId);

  // If this session was initiated by an authenticated owner/player, confirm their phone in Supabase Auth.
  if (session.user_id) {
    try {
      await admin.auth.admin.updateUserById(session.user_id, {
        phone: profile.phone,
        phone_confirm: true,
      });
    } catch {
      // Non-fatal if phone is already bound to another account; session remains verified for proof flow.
    }
  }

  return NextResponse.json({ ok: true, status: 'verified' });
}
