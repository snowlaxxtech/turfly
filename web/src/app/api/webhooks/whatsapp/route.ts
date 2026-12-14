import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { getWhatsAppConfig, sendZeroCollisionAutoReply } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  const cfg = getWhatsAppConfig();

  if (mode === 'subscribe' && cfg.verifyToken && token === cfg.verifyToken && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { 'content-type': 'text/plain' } });
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

function verifyMetaSignature(rawBody: string, headerSig: string, appSecret: string): boolean {
  if (!appSecret) return true;
  if (!headerSig.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const provided = headerSig.slice('sha256='.length);
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
}

/**
 * Meta WhatsApp Cloud API Webhook Receiver (POST):
 * 1. Updates `whatsapp_logs.status` for delivery / read / failure callbacks.
 * 2. On incoming player replies, fires the Zero Reply-Collision auto-responder
 *    directing the player to their booked turf's direct WhatsApp contact.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const cfg = getWhatsAppConfig();
  const sig = request.headers.get('x-hub-signature-256') || '';
  if (!verifyMetaSignature(rawBody, sig, cfg.appSecret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let payload: Record<string, any>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const admin = isServiceRoleConfigured() ? supabaseAdminClient() : null;
  const entries = Array.isArray(payload.entry) ? payload.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value;
      if (!value || typeof value !== 'object') continue;

      // 1. Delivery status callbacks
      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      if (admin) {
        for (const st of statuses) {
          const msgId = typeof st?.id === 'string' ? st.id : null;
          const nextStatus = typeof st?.status === 'string' ? st.status : null;
          if (!msgId || !nextStatus) continue;
          const errMsg =
            Array.isArray(st?.errors) && st.errors[0]?.message
              ? String(st.errors[0].message).slice(0, 240)
              : null;
          await admin
            .from('whatsapp_logs')
            .update({
              status: nextStatus,
              error_message: errMsg ?? undefined,
              updated_at: new Date().toISOString(),
            })
            .eq('provider_message_id', msgId);
        }
      }

      // 2. Incoming player messages -> Zero Reply-Collision auto-responder
      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        const from = typeof msg?.from === 'string' ? msg.from : null;
        if (!from) continue;

        let venueId: string | null = null;
        let venueName: string | null = null;
        let ownerPhone: string | null = null;

        if (admin) {
          const last10 = from.replace(/\D/g, '').slice(-10);
          const { data: recentLog } = await admin
            .from('whatsapp_logs')
            .select('venue_id, venues(id, name, whatsapp_number, contact_phone, public_phone)')
            .ilike('recipient_phone', `%${last10}`)
            .not('venue_id', 'is', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const vRaw = (recentLog as any)?.venues;
          const venue = Array.isArray(vRaw) ? vRaw[0] : vRaw;
          if (venue) {
            venueId = venue.id || null;
            venueName = venue.name || null;
            ownerPhone = venue.whatsapp_number || venue.contact_phone || venue.public_phone || null;
          }
        }

        await sendZeroCollisionAutoReply({
          venueId,
          venueName,
          ownerPhone,
          toPhone: from,
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
