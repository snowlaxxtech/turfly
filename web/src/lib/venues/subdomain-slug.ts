/**
 * Builds a clean, DNS-safe subdomain label from a venue name without
 * chopping words in half. Caps at `maxLength` (default 48, well under the
 * 63-char RFC 1035 DNS label limit) while respecting word boundaries.
 */
export const MAX_TURF_NAME_LENGTH = 80;
export const MAX_SUBDOMAIN_LABEL_LENGTH = 48;

export function toVenueSubdomainSlug(
  raw: string,
  fallback = 'greenlane-turf',
  maxLength = MAX_SUBDOMAIN_LABEL_LENGTH
): string {
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!normalized) return fallback;

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;

  let result = '';
  for (const word of words) {
    const candidate = result ? `${result}-${word}` : word;
    if (candidate.length <= maxLength) {
      result = candidate;
    } else if (!result) {
      result = word.slice(0, maxLength).replace(/-+$/, '');
      break;
    } else {
      break;
    }
  }

  return result || fallback;
}

export function formatVenueSubdomain(raw: string, fallback = 'greenlane-turf'): string {
  return `${toVenueSubdomainSlug(raw, fallback)}.bookturfly.in`;
}
