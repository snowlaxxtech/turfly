import { describe, expect, it } from 'vitest';
import { formatAddressLines, mapsPreviewHref, resolveMapsHref } from './maps';

describe('resolveMapsHref', () => {
  it('prefers an owner directions URL over every other source', () => {
    expect(
      resolveMapsHref({
        directions_url: 'https://maps.example.com/directions',
        google_maps_url: 'https://maps.google.com/legacy',
        google_place_id: 'place-1',
        lat: 13.08,
        lng: 80.27,
        name: 'Green Lane',
        city: 'Chennai',
      })
    ).toBe('https://maps.example.com/directions');
  });

  it('falls back to a stored Google Maps URL', () => {
    expect(resolveMapsHref({ google_maps_url: 'https://maps.google.com/legacy' })).toBe(
      'https://maps.google.com/legacy'
    );
  });

  it('uses a place ID before coordinates', () => {
    const href = resolveMapsHref({ google_place_id: 'ChIJ123', lat: 13.08, lng: 80.27 });
    expect(href).toContain('destination_place_id=ChIJ123');
  });

  it('builds a directions URL from coordinates', () => {
    expect(resolveMapsHref({ lat: 13.08, lng: 80.27 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=13.08,80.27'
    );
  });

  it('accepts coordinates supplied as strings', () => {
    expect(resolveMapsHref({ lat: '13.08', lng: '80.27' })).toContain('destination=13.08,80.27');
  });

  it('ignores invalid coordinates and uses the address instead', () => {
    const href = resolveMapsHref({ lat: 999, lng: 80.27, name: 'Green Lane', city: 'Chennai' });
    expect(href).toContain('/maps/search/');
    expect(href).toContain('Green%20Lane');
  });

  it('never returns a dangerous URL scheme', () => {
    const href = resolveMapsHref({
      directions_url: 'javascript:alert(1)',
      google_maps_url: 'data:text/html,<script>alert(1)</script>',
      name: 'Green Lane',
    });
    expect(href).not.toContain('javascript');
    expect(href).not.toContain('data:');
    expect(href).toContain('Green%20Lane');
  });

  it('returns null when nothing usable is supplied', () => {
    expect(resolveMapsHref(null)).toBeNull();
    expect(resolveMapsHref({})).toBeNull();
  });
});

describe('mapsPreviewHref', () => {
  it('prefers a place ID preview', () => {
    expect(mapsPreviewHref({ google_place_id: 'ChIJ123' })).toContain('query_place_id=ChIJ123');
  });

  it('uses coordinates for the preview when no place ID exists', () => {
    expect(mapsPreviewHref({ lat: 13.08, lng: 80.27 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=13.08,80.27'
    );
  });
});

describe('formatAddressLines', () => {
  it('returns the street line and the city line', () => {
    expect(formatAddressLines({ address: '12 Green Lane', city: 'Chennai' })).toEqual([
      '12 Green Lane',
      'Chennai',
    ]);
  });

  it('omits empty parts', () => {
    expect(formatAddressLines({ address: '12 Green Lane' })).toEqual(['12 Green Lane']);
    expect(formatAddressLines(null)).toEqual([]);
  });
});
