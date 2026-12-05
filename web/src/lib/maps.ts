export interface VenueMapLocation {
  directions_url?: string | null;
  google_maps_url?: string | null;
  google_place_id?: string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  name?: string | null;
  address?: string | null;
  city?: string | null;
}

function cleanHttp(value: string | null | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function coordinates(location: VenueMapLocation): { lat: number; lng: number } | null {
  const lat = typeof location.lat === 'string' ? Number(location.lat) : location.lat;
  const lng = typeof location.lng === 'string' ? Number(location.lng) : location.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/**
 * The single source of truth for "open directions". Prefers an owner-supplied
 * URL, then a Place ID, then coordinates, and only then a text search of the
 * address. Never invents a location.
 */
export function resolveMapsHref(location: VenueMapLocation | null | undefined): string | null {
  if (!location) return null;
  const direct = cleanHttp(location.directions_url) || cleanHttp(location.google_maps_url);
  if (direct) return direct;

  const placeId = (location.google_place_id || '').trim();
  if (placeId) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(placeId)}&destination_place_id=${encodeURIComponent(placeId)}`;
  }

  const point = coordinates(location);
  if (point) {
    return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
  }

  const query = [location.name, location.address, location.city]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
  if (query) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  return null;
}

export function mapsPreviewHref(location: VenueMapLocation | null | undefined): string | null {
  if (!location) return null;
  const placeId = (location.google_place_id || '').trim();
  if (placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeId)}&query_place_id=${encodeURIComponent(placeId)}`;
  }
  const point = coordinates(location);
  if (point) return `https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`;
  return resolveMapsHref(location);
}

export function formatAddressLines(location: VenueMapLocation | null | undefined): string[] {
  if (!location) return [];
  const lines: string[] = [];
  if (location.address) lines.push(location.address);
  const tail = [location.city].map((part) => (part || '').trim()).filter(Boolean).join(', ');
  if (tail) lines.push(tail);
  return lines;
}
