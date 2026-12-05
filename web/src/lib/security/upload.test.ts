import { describe, expect, it } from 'vitest';
import {
  MAX_UPLOAD_BYTES,
  randomObjectName,
  sanitizeFilename,
  validateUpload,
} from './upload';

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x18, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38,
]);
const AVIF = new Uint8Array([
  0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70,
  0x61, 0x76, 0x69, 0x66, 0x6d, 0x69, 0x66, 0x31,
]);

describe('upload validation', () => {
  it('accepts allow-listed image signatures', () => {
    expect(validateUpload({ filename: 'photo.png', declaredMime: 'image/png', bytes: PNG })).toMatchObject({
      ok: true,
      mime: 'image/png',
      extension: 'png',
    });
    expect(validateUpload({ filename: 'photo.jpg', declaredMime: 'image/jpeg', bytes: JPEG })).toMatchObject({
      ok: true,
      extension: 'jpg',
    });
    expect(validateUpload({ filename: 'photo.webp', declaredMime: 'image/webp', bytes: WEBP })).toMatchObject({
      ok: true,
      extension: 'webp',
    });
    expect(validateUpload({ filename: 'photo.avif', declaredMime: 'image/avif', bytes: AVIF })).toMatchObject({
      ok: true,
      extension: 'avif',
    });
  });

  it('accepts MIME parameters but rejects mismatched declarations', () => {
    expect(
      validateUpload({
        filename: 'photo.png',
        declaredMime: 'image/png; charset=binary',
        bytes: PNG,
      }).ok
    ).toBe(true);

    expect(
      validateUpload({ filename: 'photo.png', declaredMime: 'image/jpeg', bytes: PNG })
    ).toEqual({ ok: false, code: 'type_mismatch' });
  });

  it('rejects SVG/HTML and unlisted file types', () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(
      validateUpload({ filename: 'logo.png', declaredMime: 'image/png', bytes: svg })
    ).toEqual({ ok: false, code: 'unsupported_signature' });
    expect(
      validateUpload({ filename: 'logo.svg', declaredMime: 'image/svg+xml', bytes: svg })
    ).toEqual({ ok: false, code: 'unsupported_mime' });
    expect(
      validateUpload({ filename: 'payload.exe', declaredMime: 'image/png', bytes: PNG })
    ).toEqual({ ok: false, code: 'unsupported_extension' });
  });

  it('enforces size, non-empty and signature checks', () => {
    expect(
      validateUpload({ filename: 'photo.png', declaredMime: 'image/png', bytes: new Uint8Array() })
    ).toEqual({ ok: false, code: 'empty_file' });
    expect(
      validateUpload({
        filename: 'photo.png',
        declaredMime: 'image/png',
        bytes: PNG,
        maxBytes: 4,
      })
    ).toEqual({ ok: false, code: 'too_large' });
    expect(
      validateUpload({
        filename: 'photo.png',
        declaredMime: 'image/png',
        bytes: new TextEncoder().encode('not really a png'),
      })
    ).toEqual({ ok: false, code: 'unsupported_signature' });
    expect(MAX_UPLOAD_BYTES).toBeGreaterThan(1024);
  });

  it('sanitises display names and never returns path segments', () => {
    expect(sanitizeFilename('../../evil.png')).toBe('evil.png');
    expect(sanitizeFilename('..\\..\\evil photo.png')).toBe('evil-photo.png');
    expect(sanitizeFilename('...')).toBeNull();
    expect(sanitizeFilename('bad\u0000name.png')).toBeNull();
  });

  it('generates random object names only for allowed extensions', () => {
    expect(randomObjectName('png', 'safe-id')).toBe('safe-id.png');
    expect(randomObjectName('.webp', 'safe-id')).toBe('safe-id.webp');
    expect(randomObjectName('svg', 'safe-id')).toBeNull();
    expect(randomObjectName('exe', 'safe-id')).toBeNull();
  });
});
