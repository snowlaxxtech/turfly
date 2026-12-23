import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGuardContext } from '@/lib/auth/guards';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { randomObjectName, validateUpload } from '@/lib/security/upload';
import { MAX_IMAGE_UPLOAD_BYTES } from '@/lib/security/upload-client';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

export const dynamic = 'force-dynamic';

const MULTIPART_OVERHEAD_BYTES = 1024 * 1024;

const fieldsSchema = z.object({
  venue_id: z.string().uuid(),
  kind: z.enum(['cover', 'gallery', 'panorama', 'logo', 'receipt']).default('gallery'),
});

const RECEIPT_PDF_MIME = 'application/pdf';

function normalizedMime(value: string): string {
  return value.split(';')[0]?.trim().toLowerCase() || '';
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function randomPdfObjectName(): string | null {
  const id = globalThis.crypto?.randomUUID?.();
  return id && /^[A-Za-z0-9-]{8,128}$/.test(id) ? `${id}.pdf` : null;
}

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'owner_uploads'), 30, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(request, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const declaredLength = request.headers.get('content-length');
  if (!declaredLength) {
    return publicErrorResponse(request, { code: 'length_required', status: 411 });
  }
  const length = Number(declaredLength);
  if (!Number.isInteger(length) || length < 0) {
    return publicErrorResponse(request, { code: 'invalid_request', status: 400 });
  }
  if (length > MAX_IMAGE_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return publicErrorResponse(request, { code: 'payload_too_large', status: 413 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(request, { code: 'unauthorized', status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return publicErrorResponse(request, { code: 'invalid_body', status: 400 });
  }

  const parsed = fieldsSchema.safeParse({
    venue_id: String(form.get('venue_id') || ''),
    kind: String(form.get('kind') || 'gallery'),
  });
  if (!parsed.success) {
    return publicErrorResponse(request, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', parsed.data.venue_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  let useAdminStorage = false;
  const isReceipt = parsed.data.kind === 'receipt';

  if (!member) {
    if (isReceipt) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
    const guard = await getGuardContext();
    if (!guard.isPlatformAdmin || !isServiceRoleConfigured()) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
    useAdminStorage = true;
  } else if (isReceipt) {
    const [{ data: canViewFinance }, { data: canManageBookings }, { data: canMarkCollected }] =
      await Promise.all([
        supabase.rpc('has_venue_permission', {
          p_venue_id: parsed.data.venue_id,
          p_permission: 'view_finance',
        }),
        supabase.rpc('has_venue_permission', {
          p_venue_id: parsed.data.venue_id,
          p_permission: 'manage_bookings',
        }),
        supabase.rpc('has_venue_permission', {
          p_venue_id: parsed.data.venue_id,
          p_permission: 'mark_collected',
        }),
      ]);
    if (canViewFinance !== true && canManageBookings !== true && canMarkCollected !== true) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
  } else {
    const [{ data: canManageWebsite }, { data: canManageResources }] = await Promise.all([
      supabase.rpc('has_venue_permission', {
        p_venue_id: parsed.data.venue_id,
        p_permission: 'manage_website',
      }),
      supabase.rpc('has_venue_permission', {
        p_venue_id: parsed.data.venue_id,
        p_permission: 'manage_resources',
      }),
    ]);
    if (!canManageWebsite && !canManageResources) {
      return publicErrorResponse(request, { code: 'forbidden', status: 403 });
    }
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return publicErrorResponse(request, { code: 'invalid_request', status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let uploadMime: string;
  let extension: string;
  if (isReceipt && normalizedMime(file.type) === RECEIPT_PDF_MIME) {
    if (!hasPdfSignature(bytes)) {
      return publicErrorResponse(request, { code: 'invalid_request', status: 400 });
    }
    uploadMime = RECEIPT_PDF_MIME;
    extension = 'pdf';
  } else {
    const validation = validateUpload({
      filename: file.name,
      declaredMime: file.type,
      bytes,
      maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    });
    if (!validation.ok) {
      return publicErrorResponse(request, { code: 'invalid_request', status: 400 });
    }
    uploadMime = validation.mime;
    extension = validation.extension;
  }

  const objectName =
    extension === 'pdf' ? randomPdfObjectName() : randomObjectName(extension);
  if (!objectName) {
    return publicErrorResponse(request, { code: 'request_failed', status: 500 });
  }
  const path = `${parsed.data.venue_id}/${parsed.data.kind}-${objectName}`;
  const storageClient = useAdminStorage ? supabaseAdminClient() : supabase;
  const { error } = await storageClient.storage.from('venue-images').upload(path, bytes, {
    contentType: uploadMime,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    logServerFailure(request, 'owner_upload_failed', { code: error.name });
    return publicErrorResponse(request, { code: 'service_unavailable', status: 503 });
  }

  const { data } = storageClient.storage.from('venue-images').getPublicUrl(path);
  if (!data?.publicUrl) {
    logServerFailure(request, 'owner_upload_missing_url');
    return publicErrorResponse(request, { code: 'request_failed', status: 500 });
  }
  return NextResponse.json({ url: data.publicUrl, path });
}
