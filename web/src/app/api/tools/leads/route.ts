import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const leadSchema = z.object({
  toolSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  whatsappPhone: z
    .string()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian WhatsApp number.'),
  turfName: z.string().trim().max(120).optional().default(''),
  actionKind: z.string().trim().min(2).max(40).optional().default('export'),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'tool-leads'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = leadSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter a valid 10-digit WhatsApp number.' },
      { status: 400 }
    );
  }

  const normalizedPhone = `+91${parsed.data.whatsappPhone}`;

  if (isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      await admin.from('tool_leads').insert({
        tool_slug: parsed.data.toolSlug,
        turf_name: parsed.data.turfName || null,
        whatsapp_phone: normalizedPhone,
        action_kind: parsed.data.actionKind,
        metadata: {
          user_agent: (request.headers.get('user-agent') || '').slice(0, 180),
        },
      });
    } catch {
      // Do not block the owner from exporting if the migration is pending in a staging env.
    }
  }

  return NextResponse.json({ ok: true, phone: normalizedPhone }, { status: 201 });
}
