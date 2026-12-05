import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_STEP_COUNT,
  clampWizardStep,
  extractCoordinatesFromMapsUrl,
  isValidIndianMobile,
  isValidPincode,
  normalizeSlugInput,
  readinessChecks,
  safeGoogleReviewUrl,
  stepProgress,
  toTenDigitPhone,
  validateCoordinatePair,
  validatePublishReadiness,
  validateStep,
  wizardStepFromDraft,
} from './steps';

function validData() {
  return {
    business: {
      owner_name: 'Ravi Shankar',
      business_name: 'Green Arena',
      legal_name: '',
      business_type: 'proprietorship',
      contact_phone: '9876543210',
      language: 'en',
    },
    venue: {
      venue_name: 'Green Arena Vasai',
      category: 'multiple',
      description: 'Floodlit turf with parking and changing rooms.',
      established_year: 2020,
      contact_phone: '9876543210',
      website: 'https://greenarena.example',
      address_line: 'Plot 42, Bypass Road',
      locality: 'Vasai West',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '401202',
      landmark: '',
      google_maps_url: 'https://maps.app.goo.gl/abc123',
      google_business_status: 'not_sure',
      google_business_url: 'https://g.page/green-arena',
      google_review_url: 'https://g.page/r/abc/review',
      lat: '',
      lng: '',
      map_confirmed: true,
    },
    slug: 'green-arena',
    sports: ['football-5'],
    courts: [
      {
        name: 'Court 1',
        sport: 'football-5',
        indoor: false,
        duration: 60,
        buffer_minutes: 0,
        is_active: true,
      },
    ],
    hours: Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      open: '06:00',
      close: '23:00',
      closed: false,
    })),
    pricing: { weekday_paise: 80000, weekend_paise: 95000, duration: 60 },
    assets: {
      cover_image: 'https://images.unsplash.com/photo-1',
      gallery_images: [] as string[],
      logo_url: '',
      amenities: [] as any[],
    },
    branding: {
      theme: 'field-green',
      accent: '#5c7a24',
      sections: {},
      socials: {},
      seo_title: '',
      seo_description: '',
    },
    policies: {
      cancellation_hours: 4,
      refund_percentage: 100,
      reschedule_hours: 4,
      rain_policy: '',
      payment_policy: 'pay_at_venue',
      advance_percent: 25,
    },
    declarations: { accurate: true, photo_rights: true, terms: true },
  };
}

describe('onboarding progress helpers', () => {
  it('clamps wizard steps to the eight-step range', () => {
    expect(clampWizardStep(0)).toBe(1);
    expect(clampWizardStep(1)).toBe(1);
    expect(clampWizardStep(8)).toBe(8);
    expect(clampWizardStep(99)).toBe(8);
    expect(clampWizardStep('4')).toBe(4);
    expect(clampWizardStep('nope')).toBe(1);
  });

  it('computes progress from the current step', () => {
    expect(stepProgress(1)).toEqual({ current: 1, total: ONBOARDING_STEP_COUNT, percent: 13 });
    expect(stepProgress(8)).toEqual({ current: 8, total: 8, percent: 100 });
  });

  it('resumes from the persisted wizard step before the database step', () => {
    expect(wizardStepFromDraft({ current_step: 4, payload: { _wizard_step: 7 } })).toBe(7);
    expect(wizardStepFromDraft({ current_step: 4, payload: {} })).toBe(4);
    expect(wizardStepFromDraft({ current_step: 4, payload: { _wizard_step: 99 } })).toBe(8);
    expect(wizardStepFromDraft(null)).toBe(1);
  });

  it('normalises slugs and phone numbers', () => {
    expect(normalizeSlugInput('  Green Arena!! ')).toBe('green-arena');
    expect(normalizeSlugInput('--a---b--')).toBe('a-b');
    expect(toTenDigitPhone('+91 98765 43210')).toBe('9876543210');
    expect(isValidIndianMobile('+91 98765 43210')).toBe(true);
    expect(isValidIndianMobile('12345')).toBe(false);
    expect(isValidPincode('401202')).toBe(true);
    expect(isValidPincode('4012')).toBe(false);
  });
});

describe('location coordinates and links', () => {
  it('requires both coordinates and validates bounds', () => {
    expect(validateCoordinatePair('', '')).toEqual({ lat: null, lng: null, error: null });
    expect(validateCoordinatePair('19.2', '').error).toMatch(/both latitude and longitude/i);
    expect(validateCoordinatePair('99', '72').error).toMatch(/Latitude/i);
    expect(validateCoordinatePair('19', '200').error).toMatch(/Longitude/i);
    expect(validateCoordinatePair('19.2183', '72.9781')).toEqual({ lat: 19.2183, lng: 72.9781, error: null });
  });

  it('parses explicit coordinates from Google Maps links without geocoding', () => {
    expect(extractCoordinatesFromMapsUrl('https://www.google.com/maps/place/X/@19.2183,72.9781,15z')).toEqual({
      lat: 19.2183,
      lng: 72.9781,
    });
    expect(
      extractCoordinatesFromMapsUrl('https://www.google.com/maps/place/X/data=!3d19.2183!4d72.9781'),
    ).toEqual({ lat: 19.2183, lng: 72.9781 });
    expect(extractCoordinatesFromMapsUrl('https://maps.app.goo.gl/abc123')).toBeNull();
    expect(extractCoordinatesFromMapsUrl('https://example.com/maps/@19.2183,72.9781')).toBeNull();
  });

  it('allows Google review hosts only', () => {
    expect(safeGoogleReviewUrl('https://g.page/r/abc/review')).toBe('https://g.page/r/abc/review');
    expect(safeGoogleReviewUrl('https://search.google.com/local/writereview?placeid=abc')).toBe(
      'https://search.google.com/local/writereview?placeid=abc',
    );
    expect(safeGoogleReviewUrl('https://google.com.evil.example/review')).toBeNull();
    expect(safeGoogleReviewUrl('http://g.page/r/abc/review')).toBeNull();
  });
});

describe('step validation', () => {
  it('accepts a complete eight-step payload', () => {
    const data = validData();
    for (let step = 1; step <= 8; step += 1) {
      expect(validateStep(step, data), `step ${step}`).toEqual({ ok: true });
    }
    expect(validatePublishReadiness(data, { phoneVerified: true, reservedSlug: 'green-arena' })).toEqual({ ok: true });
  });

  it('validates business identity', () => {
    const data = validData();
    data.business.owner_name = '';
    expect(validateStep(1, data)).toMatchObject({ ok: false, firstField: 'owner_name' });
    data.business.owner_name = 'Ravi';
    data.business.contact_phone = '12345';
    expect(validateStep(1, data)).toMatchObject({ ok: false, firstField: 'business_contact_phone' });
  });

  it('validates venue basics and HTTPS website links', () => {
    const data = validData();
    data.venue.website = 'http://example.com';
    expect(validateStep(2, data)).toMatchObject({ ok: false, firstField: 'venue_website' });
    data.venue.website = 'https://example.com';
    data.venue.venue_name = 'AB';
    expect(validateStep(2, data)).toMatchObject({ ok: false, firstField: 'venue_name' });
  });

  it('requires an explicit map confirmation and a safe map link or coordinates', () => {
    const data = validData();
    data.venue.map_confirmed = false;
    expect(validateStep(3, data)).toMatchObject({ ok: false, firstField: 'venue_map_confirmed' });

    data.venue.map_confirmed = true;
    data.venue.google_maps_url = '';
    data.venue.lat = '';
    data.venue.lng = '';
    expect(validateStep(3, data)).toMatchObject({ ok: false, firstField: 'venue_google_maps_url' });

    data.venue.lat = '19.2183';
    data.venue.lng = '72.9781';
    expect(validateStep(3, data)).toEqual({ ok: true });

    data.venue.google_review_url = 'https://example.com/review';
    expect(validateStep(3, data)).toMatchObject({ ok: false, firstField: 'venue_google_review_url' });
  });

  it('rejects reserved or malformed subdomains', () => {
    const data = validData();
    data.slug = 'admin';
    expect(validateStep(4, data)).toMatchObject({ ok: false, firstField: 'venue_slug' });
    data.slug = 'Green Arena';
    expect(validateStep(4, data)).toMatchObject({ ok: false, firstField: 'venue_slug' });
  });

  it('validates courts and schedule', () => {
    const data = validData();
    data.sports = [];
    expect(validateStep(5, data)).toMatchObject({ ok: false, firstField: 'sports' });

    const noSport = validData();
    noSport.courts[0].duration = 5;
    expect(validateStep(5, noSport)).toMatchObject({ ok: false, firstField: 'court_0_duration' });

    const duplicateDay = validData();
    duplicateDay.hours[1].weekday = 0;
    expect(validateStep(5, duplicateDay)).toMatchObject({ ok: false, firstField: 'hours_1_open' });

    const allClosed = validData();
    allClosed.hours = allClosed.hours.map((hour) => ({ ...hour, closed: true }));
    expect(validateStep(5, allClosed)).toMatchObject({ ok: false, firstField: 'hours_0_open' });
  });

  it('validates prices, payment mode and advance percentage', () => {
    const data = validData();
    data.pricing.weekday_paise = 4000;
    expect(validateStep(6, data)).toMatchObject({ ok: false, firstField: 'pricing_weekday' });

    data.pricing.weekday_paise = 80000;
    data.policies.payment_policy = 'advance_online';
    delete (data.policies as any).advance_percent;
    expect(validateStep(6, data)).toMatchObject({ ok: false, firstField: 'policies_advance_percent' });

    data.policies.payment_policy = 'cash_only';
    expect(validateStep(6, data)).toMatchObject({ ok: false, firstField: 'policies_payment_policy' });
  });

  it('validates photos, theme and gallery safety', () => {
    const data = validData();
    data.assets.cover_image = '';
    expect(validateStep(7, data)).toMatchObject({ ok: false, firstField: 'assets_cover_image' });

    data.assets.cover_image = 'https://evil.example/cover.jpg';
    expect(validateStep(7, data)).toMatchObject({ ok: false, firstField: 'assets_cover_image' });

    data.assets.cover_image = 'https://images.unsplash.com/photo-1';
    data.branding.theme = 'neon';
    expect(validateStep(7, data)).toMatchObject({ ok: false, firstField: 'branding_theme' });

    data.branding.theme = 'field-green';
    data.branding.accent = 'green';
    expect(validateStep(7, data)).toMatchObject({ ok: false, firstField: 'branding_accent' });

    data.branding.accent = '#5c7a24';
    data.assets.gallery_images = ['https://evil.example/gallery.jpg'];
    expect(validateStep(7, data)).toMatchObject({ ok: false, firstField: 'assets_gallery_images' });
  });

  it('requires every declaration', () => {
    const data = validData();
    data.declarations.photo_rights = false;
    expect(validateStep(8, data)).toMatchObject({ ok: false, firstField: 'declaration_photo_rights' });
  });

  it('blocks publish when mobile, subdomain or earlier steps are incomplete', () => {
    const data = validData();
    expect(validatePublishReadiness(data, { phoneVerified: false, reservedSlug: 'green-arena' })).toMatchObject({
      ok: false,
      firstField: 'verify-mobile',
    });
    expect(validatePublishReadiness(data, { phoneVerified: true, reservedSlug: 'other' })).toMatchObject({
      ok: false,
      firstField: 'venue_slug',
    });

    data.assets.cover_image = '';
    expect(validatePublishReadiness(data, { phoneVerified: true, reservedSlug: 'green-arena' })).toMatchObject({
      ok: false,
      step: 7,
    });
  });
});

describe('readiness checks', () => {
  it('reports each required onboarding area', () => {
    const data = validData();
    const checks = readinessChecks(data, { phoneVerified: true, reservedSlug: 'green-arena' });
    expect(checks).toHaveLength(9);
    expect(checks.every((check) => check.ok)).toBe(true);

    const mismatch = readinessChecks(data, { phoneVerified: true, reservedSlug: 'other' });
    expect(mismatch.find((check) => check.key === 'website')).toMatchObject({ ok: false, step: 4 });
  });
});
