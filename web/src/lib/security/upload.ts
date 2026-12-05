/**
 * Image-upload validation for future owner/staff media flows.
 *
 * No current component imports this helper yet; it exists so any upload route
 * added later can enforce the same allow-list on the server. Signature checks
 * are necessary but not sufficient: payloads should still be re-encoded and
 * stored under random, tenant-prefixed object names.
 *
 * Deliberately rejected: SVG, HTML, JS, PDF, archives, executables and any file
 * without a JPEG/PNG/WebP/AVIF magic-byte signature.
 */

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MiB

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
export type AllowedImageExtension = 'jpg' | 'jpeg' | 'png' | 'webp' | 'avif';

export type UploadFailureCode =
  | 'empty_file'
  | 'too_large'
  | 'unsafe_filename'
  | 'unsupported_mime'
  | 'unsupported_extension'
  | 'type_mismatch'
  | 'unsupported_signature';

export interface UploadCandidate {
  filename: string;
  declaredMime: string;
  bytes: Uint8Array;
  maxBytes?: number;
}

export type UploadValidationResult =
  | {
      ok: true;
      mime: AllowedImageMime;
      extension: AllowedImageExtension;
      safeName: string;
      size: number;
    }
  | { ok: false; code: UploadFailureCode };

const IMAGE_TYPES: Record<
  AllowedImageMime,
  { extensions: readonly AllowedImageExtension[]; detect: (bytes: Uint8Array) => boolean }
> = {
  'image/jpeg': {
    extensions: ['jpg', 'jpeg'],
    detect: (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  'image/png': {
    extensions: ['png'],
    detect: (bytes) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  'image/webp': {
    extensions: ['webp'],
    detect: (bytes) =>
      bytes.length >= 12 &&
      ascii(bytes, 0, 4) === 'RIFF' &&
      ascii(bytes, 8, 12) === 'WEBP',
  },
  'image/avif': {
    extensions: ['avif'],
    detect: (bytes) => {
      if (bytes.length < 12 || ascii(bytes, 4, 8) !== 'ftyp') return false;
      const brand = ascii(bytes, 8, 12);
      return brand === 'avif' || brand === 'avis';
    },
  },
};

const ALLOWED_EXTENSIONS = new Set<AllowedImageExtension>(
  Object.values(IMAGE_TYPES).flatMap((type) => type.extensions)
);

function ascii(bytes: Uint8Array, start: number, end: number): string {
  let value = '';
  for (let i = start; i < end; i += 1) value += String.fromCharCode(bytes[i] ?? 0);
  return value;
}

function looksLikeMarkup(bytes: Uint8Array): boolean {
  let i = 0;
  // Skip a UTF-8 BOM and leading whitespace.
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) i = 3;
  while (i < bytes.length && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)) {
    i += 1;
  }
  const first = bytes[i];
  return first === 0x3c /* < */ || (first === 0x25 && ascii(bytes, i, i + 4) === '%PDF');
}

function basename(filename: string): string {
  return filename.split(/[\\/]/).pop() || '';
}

function extensionOf(filename: string): string | null {
  const base = basename(filename);
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return null;
  return base.slice(dot + 1).toLowerCase();
}

/**
 * Remove path segments/control characters and keep a bounded display-safe name.
 * Storage code must still generate its own object key; this is not a path.
 */
export function sanitizeFilename(filename: string): string | null {
  const base = basename(filename);
  if (!base || /[\u0000-\u001f\u007f]/.test(base)) return null;
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 120);
  return cleaned || null;
}

export function validateUpload(candidate: UploadCandidate): UploadValidationResult {
  const { bytes } = candidate;
  if (!bytes || bytes.byteLength === 0) return { ok: false, code: 'empty_file' };

  const maxBytes = Number.isFinite(candidate.maxBytes) && (candidate.maxBytes ?? 0) > 0
    ? Math.floor(candidate.maxBytes as number)
    : MAX_UPLOAD_BYTES;
  if (bytes.byteLength > maxBytes) return { ok: false, code: 'too_large' };

  const declaredMime = candidate.declaredMime.split(';')[0]?.trim().toLowerCase() as AllowedImageMime;
  const type = IMAGE_TYPES[declaredMime];
  if (!type) return { ok: false, code: 'unsupported_mime' };

  const extension = extensionOf(candidate.filename);
  if (!extension) return { ok: false, code: 'unsupported_extension' };
  if (!ALLOWED_EXTENSIONS.has(extension as AllowedImageExtension)) {
    return { ok: false, code: 'unsupported_extension' };
  }
  if (!type.extensions.includes(extension as AllowedImageExtension)) {
    return { ok: false, code: 'type_mismatch' };
  }

  if (looksLikeMarkup(bytes)) return { ok: false, code: 'unsupported_signature' };
  if (!type.detect(bytes)) return { ok: false, code: 'unsupported_signature' };

  const safeName = sanitizeFilename(candidate.filename);
  if (!safeName) return { ok: false, code: 'unsafe_filename' };

  return {
    ok: true,
    mime: declaredMime,
    extension: extension as AllowedImageExtension,
    safeName,
    size: bytes.byteLength,
  };
}

export function randomObjectName(extension: string, randomId?: string): string | null {
  const ext = extension.toLowerCase().replace(/^\./, '');
  if (!ALLOWED_EXTENSIONS.has(ext as AllowedImageExtension)) return null;
  const id = randomId || globalThis.crypto?.randomUUID?.();
  // Never allow caller-supplied path fragments in an object key.
  if (!id || !/^[A-Za-z0-9_-]{3,128}$/.test(id)) return null;
  return `${id}.${ext}`;
}
