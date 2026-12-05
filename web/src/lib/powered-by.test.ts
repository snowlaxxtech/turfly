import { describe, expect, it } from 'vitest';
import { buildPoweredByOwnerUrl, POWERED_BY_ATTRIBUTION } from '@/components/growth/powered-by';

describe('buildPoweredByOwnerUrl', () => {
  it('links to the owner page with ref and UTM values', () => {
    const url = buildPoweredByOwnerUrl('green-field');
    const parsed = new URL(url, 'https://turfly.example');

    expect(parsed.pathname).toBe('/for-owners');
    expect(parsed.searchParams.get('ref')).toBe('green-field');
    expect(parsed.searchParams.get('utm_source')).toBe(POWERED_BY_ATTRIBUTION.utmSource);
    expect(parsed.searchParams.get('utm_medium')).toBe(POWERED_BY_ATTRIBUTION.utmMedium);
    expect(parsed.searchParams.get('utm_campaign')).toBe(POWERED_BY_ATTRIBUTION.utmCampaign);
    expect(parsed.searchParams.get('utm_content')).toBe('green-field');
  });

  it('normalises unsafe slug characters for the referral parameter', () => {
    const url = buildPoweredByOwnerUrl('  Green Field <Turf>  ');
    const parsed = new URL(url, 'https://turfly.example');

    expect(parsed.searchParams.get('ref')).toBe('greenfieldturf');
    expect(parsed.searchParams.get('utm_content')).toBe('greenfieldturf');
  });

  it('still returns a valid attribution link when the slug is empty', () => {
    const url = buildPoweredByOwnerUrl('');
    const parsed = new URL(url, 'https://turfly.example');

    expect(parsed.pathname).toBe('/for-owners');
    expect(parsed.searchParams.get('ref')).toBeNull();
    expect(parsed.searchParams.get('utm_source')).toBe(POWERED_BY_ATTRIBUTION.utmSource);
  });
});
