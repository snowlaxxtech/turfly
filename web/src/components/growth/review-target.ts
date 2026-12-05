import { validateGoogleReviewUrl, validatePlaceId } from '@/lib/reviews';

/**
 * Resolves public input for the review-QR tool to the exact URL encoded in the
 * QR. The allow-list lives in lib/reviews so the public tool and the owner
 * console accept the same Google-owned hosts.
 *
 * This function never fetches the URL. Google short links are accepted as-is;
 * the QR points directly at Google with no BookTurfly redirect or tracking.
 */
export type ReviewQrMode = 'review_url' | 'place_id';

export interface ReviewQrTarget {
  url: string;
  mode: ReviewQrMode;
}

export type ReviewQrTargetResult =
  | { ok: true; target: ReviewQrTarget }
  | { ok: false; error: string };

const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{20,256}$/;

export function resolveReviewQrTarget(raw: string | null | undefined): ReviewQrTargetResult {
  const value = (raw || '').trim();
  if (!value) {
    return { ok: false, error: 'Paste your Google review link or Place ID first.' };
  }
  if (value.length > 2048) {
    return { ok: false, error: 'That input is too long. Paste just the review link or Place ID.' };
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) {
    if (!/^https:\/\//i.test(value)) {
      return { ok: false, error: 'Use the full HTTPS link from Google. HTTP links and other schemes are rejected.' };
    }
    const result = validateGoogleReviewUrl(value);
    if (!result.ok || !result.url) {
      return { ok: false, error: result.error || 'That link is not an accepted Google review link.' };
    }
    return { ok: true, target: { url: result.url, mode: 'review_url' } };
  }

  if (!PLACE_ID_PATTERN.test(value)) {
    return {
      ok: false,
      error: 'Paste a full Google review link (https://…) or a Place ID (it usually starts with “ChIJ”).',
    };
  }

  const result = validatePlaceId(value);
  if (!result.ok || !result.url) {
    return { ok: false, error: result.error || 'That Place ID does not look valid.' };
  }
  return { ok: true, target: { url: result.url, mode: 'place_id' } };
}
