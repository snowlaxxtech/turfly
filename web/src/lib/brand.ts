export const BRAND_NAME = 'BookTurfly';
export const BRAND_DOMAIN = 'bookturfly.in';
export const BRAND_URL = `https://${BRAND_DOMAIN}`;

export function venueSubdomain(slug: string): string {
  return `${slug}.${BRAND_DOMAIN}`;
}

export function venueSubdomainUrl(slug: string): string {
  return `https://${venueSubdomain(slug)}`;
}
