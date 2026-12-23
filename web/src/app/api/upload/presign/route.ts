import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGuardContext } from '@/lib/auth/guards';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { createR2PresignedUpload, isR2Configured } from '@/lib/storage/r2';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_MIMES = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/avif',
] as const;

const presignSchema = z.object({
  venueId: z.string().uuid(),
  kind: z.enum(['cover', 'gallery', 'panorama', 'logo']).default('gallery'),
  fileType: z.enum(ALLOWED_IMAGE_MIMES).default('image/webp'),
  fileSizeBytes: z.number().int().positive().max(8 * 1024 * 1024).optional(),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'upload_presign'), 40, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(request, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(request, { code: 'unauthorized', status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return publicErrorResponse(request, { code: 'invalid_body', status: 400 });
  }

  const parsed = presignSchema.safeParse(body);
  if (!parsed.success) {
    return publicErrorResponse(request, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const { venueId, kind, fileType } = parsed.data;

  // Never trust client-supplied venueId: verify membership + permission, or verified platform admin (for pre-built drafts).
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (member) {
    const [{ data: canManageWebsite }, { data: canManageResources }] = await Promise.all([
      supabase.rpc('has_venue_permission', {
        p_venue_id: venueId,
        p_permission: 'manage_website',
      }),
      supabase.rpc('has_venue_permission', {
        p_venue_id: venueId,
        p_permission: 'manage_resources',
      }),
    ]);

    if (canManageWebsite !== true && canManageResources !== true) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
  } else {
    const guard = await getGuardContext();
    if (!guard.isPlatformAdmin) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
  }

  if (!isR2Configured()) {
    return NextResponse.json({
      mode: 'supabase_fallback' as const,
      uploadEndpoint: '/api/owner/uploads',
    });
  }

  try {
    const signed = await createR2PresignedUpload({
      venueId,
      kind,
      contentType: fileType,
      expiresInSeconds: 60,
    });
    return NextResponse.json({
      mode: 'r2' as const,
      uploadUrl: signed.uploadUrl,
      publicUrl: signed.publicUrl,
      key: signed.key,
      contentType: signed.contentType,
    });
  } catch (error) {
    logServerFailure(request, 'r2_presign_failed', {
      message: error instanceof Error ? error.message : 'unknown',
    });
    return publicErrorResponse(request, { code: 'service_unavailable', status: 503 });
  }
}
