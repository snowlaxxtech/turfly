'use client';

import imageCompression from 'browser-image-compression';
import { MAX_IMAGE_UPLOAD_BYTES } from '@/lib/security/upload-client';

export type UploadImageKind = 'cover' | 'gallery' | 'panorama' | 'logo';

export interface UploadedTurfImageResult {
  publicUrl: string;
  originalBytes: number;
  compressedBytes: number;
  storageMode: 'r2' | 'supabase';
}

interface PresignResponse {
  mode: 'r2' | 'supabase_fallback';
  uploadUrl?: string;
  publicUrl?: string;
  contentType?: string;
  uploadEndpoint?: string;
}

/**
 * Compresses any mobile camera photo (5-10 MB JPEG/HEIC/PNG) down to a lightweight
 * WebP (~90-140 KB for gallery/cover, <=500 KB for 360 panoramas) right in the browser,
 * then uploads directly to Cloudflare R2 via a short-lived presigned PUT URL (zero
 * Vercel bandwidth). Gracefully falls back to BookTurfly storage if R2 env keys are
 * not yet configured.
 */
export async function uploadTurfImage(
  file: File,
  venueId: string,
  kind: UploadImageKind = 'gallery',
): Promise<UploadedTurfImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a JPEG, PNG, WebP or AVIF image.');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES * 2) {
    throw new Error('That image is larger than 16 MB. Choose a smaller photo.');
  }

  const originalBytes = file.size;

  const targetMaxSizeMB =
    kind === 'panorama' ? 0.5 : kind === 'logo' ? 0.12 : 0.15;
  const targetMaxDimension =
    kind === 'panorama' ? 2400 : kind === 'logo' ? 512 : 1200;

  let compressed: File = file;
  try {
    const output = await imageCompression(file, {
      maxSizeMB: targetMaxSizeMB,
      maxWidthOrHeight: targetMaxDimension,
      fileType: 'image/webp',
      useWebWorker: true,
      initialQuality: kind === 'panorama' ? 0.85 : 0.82,
    });
    const baseName = file.name.replace(/\.[^.]+$/, '') || kind;
    compressed =
      output instanceof File
        ? output
        : new File([output], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    // If browser canvas WebP encoding is unavailable, proceed with original file if within limit.
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      throw new Error('Image compression failed and the original file exceeds 8 MB.');
    }
    compressed = file;
  }

  const fileType = (
    compressed.type === 'image/webp' ||
    compressed.type === 'image/jpeg' ||
    compressed.type === 'image/png' ||
    compressed.type === 'image/avif'
      ? compressed.type
      : 'image/webp'
  ) as 'image/webp' | 'image/jpeg' | 'image/png' | 'image/avif';

  const presignRes = await fetch('/api/upload/presign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      venueId,
      kind,
      fileType,
      fileSizeBytes: compressed.size,
    }),
  });

  if (!presignRes.ok) {
    throw new Error('Could not start image upload. Check your permissions and try again.');
  }

  const presign = (await presignRes.json()) as PresignResponse;

  if (presign.mode === 'r2' && presign.uploadUrl && presign.publicUrl) {
    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': presign.contentType || fileType },
      body: compressed,
    });
    if (!putRes.ok) {
      throw new Error('Cloudflare R2 upload failed. Check bucket CORS policy and try again.');
    }
    return {
      publicUrl: presign.publicUrl,
      originalBytes,
      compressedBytes: compressed.size,
      storageMode: 'r2',
    };
  }

  // Graceful fallback to existing BookTurfly storage endpoint (still sending the compressed WebP!).
  const formData = new FormData();
  formData.set('venue_id', venueId);
  formData.set('kind', kind);
  formData.set('file', compressed, compressed.name || `${kind}.webp`);

  const fallbackRes = await fetch(presign.uploadEndpoint || '/api/owner/uploads', {
    method: 'POST',
    body: formData,
  });

  if (!fallbackRes.ok) {
    throw new Error('The image could not be uploaded. Check the file type and try again.');
  }

  const fallbackData = (await fallbackRes.json()) as { url?: unknown };
  if (typeof fallbackData.url !== 'string' || !/^https?:\/\//i.test(fallbackData.url)) {
    throw new Error('Upload succeeded without a usable URL. Try again.');
  }

  return {
    publicUrl: fallbackData.url,
    originalBytes,
    compressedBytes: compressed.size,
    storageMode: 'supabase',
  };
}

export function formatKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
