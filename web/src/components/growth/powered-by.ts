/**
 * "Powered by BookTurfly" attribution link used on public venue websites.
 *
 * The ref parameter tells /for-owners which venue sent the visitor. UTM values
 * keep the same referral readable in a privacy-light analytics setup.
 *
 * Entitlement note: the product plan describes removing this footer on a paid
 * plan. No server-verified remove-attribution entitlement exists in the schema
 * today, so this helper always returns the link. Do not add a client-side flag
 * to hide it; coordinate with supabase-architect first.
 */
export const POWERED_BY_ATTRIBUTION = {
  refParam: 'ref',
  utmSource: 'venue_site',
  utmMedium: 'powered_by',
  utmCampaign: 'owner_acquisition',
} as const;

export function buildPoweredByOwnerUrl(venueSlug: string, appUrl = ""): string {
  const slug = (venueSlug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 120);
  const params = new URLSearchParams();
  if (slug) params.set(POWERED_BY_ATTRIBUTION.refParam, slug);
  params.set('utm_source', POWERED_BY_ATTRIBUTION.utmSource);
  params.set('utm_medium', POWERED_BY_ATTRIBUTION.utmMedium);
  params.set('utm_campaign', POWERED_BY_ATTRIBUTION.utmCampaign);
  if (slug) params.set('utm_content', slug);
  return `${appUrl.replace(/\/$/, "")}/for-owners?${params.toString()}`;
}
