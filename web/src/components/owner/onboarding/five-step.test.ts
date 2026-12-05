import { describe, expect, it } from 'vitest';
import {
  FIVE_STEPS,
  fiveStepFromLegacyStep,
  fiveStepIdForStep,
  fiveStepProgress,
  fiveStepReadiness,
  legacyStepForFiveStep,
  resolveFiveStep,
  validateFiveStep,
} from './five-step';
import { emptyOnboardingData } from './constants';
import type { OnboardingData } from './types';

function validData(): OnboardingData {
  const data = emptyOnboardingData();
  data.business.owner_name = 'Ravi Shankar';
  data.business.business_name = 'Green Arena Group';
  data.business.business_type = 'proprietorship';
  data.venue.venue_name = 'Green Arena Vasai';
  data.venue.category = 'football';
  data.venue.address_line = 'Plot 42, Bypass Road';
  data.venue.locality = 'Vasai West';
  data.venue.city = 'Mumbai';
  data.venue.state = 'Maharashtra';
  data.venue.pincode = '401202';
  data.venue.google_maps_url = 'https://maps.app.goo.gl/abc123';
  data.venue.map_confirmed = true;
  data.slug = 'green-arena';
  data.sports = ['football-5'];
  data.courts = [{ name: 'Court 1', sport: 'football-5', duration: 60, buffer_minutes: 0, is_active: true }];
  data.pricing = { weekday_paise: 80000, weekend_paise: 95000, duration: 60 };
  data.assets.cover_image = 'https://xyz.supabase.co/storage/v1/object/public/cover.jpg';
  data.assets.gallery_images = [];
  data.assets.logo_url = '';
  data.assets.amenities = [];
  data.branding = {
    theme: 'field-green',
    accent: '',
    sections: {},
    socials: {},
    seo_title: '',
    seo_description: '',
  };
  data.declarations = { accurate: true, photo_rights: true, terms: true };
  return data;
}

describe('five-step adapter', () => {
  it('maps legacy steps into five screens', () => {
    expect(fiveStepFromLegacyStep(1)).toBe(1);
    expect(fiveStepFromLegacyStep(2)).toBe(1);
    expect(fiveStepFromLegacyStep(3)).toBe(1);
    expect(fiveStepFromLegacyStep(4)).toBe(1);
    expect(fiveStepFromLegacyStep(5)).toBe(2);
    expect(fiveStepFromLegacyStep(6)).toBe(2);
    expect(fiveStepFromLegacyStep(7)).toBe(3);
    expect(fiveStepFromLegacyStep(8)).toBe(5);
  });

  it('resumes on the exact five-step screen stored in the draft payload', () => {
    expect(resolveFiveStep({ _five_step: 'template' }, 7)).toBe(4);
    expect(resolveFiveStep({ _five_step: 'presentation' }, 7)).toBe(3);
    expect(resolveFiveStep({ _five_step: 'identity' }, 8)).toBe(1);
    expect(resolveFiveStep({}, 7)).toBe(3);
    expect(resolveFiveStep({}, 8)).toBe(5);
  });

  it('keeps the legacy save step stable for server draft compatibility', () => {
    expect(legacyStepForFiveStep(1)).toBe(4);
    expect(legacyStepForFiveStep(2)).toBe(6);
    expect(legacyStepForFiveStep(3)).toBe(7);
    expect(legacyStepForFiveStep(4)).toBe(7);
    expect(legacyStepForFiveStep(5)).toBe(8);
    expect(fiveStepIdForStep(4)).toBe('template');
  });

  it('reports five-step progress instead of eight-step progress', () => {
    expect(fiveStepProgress(3)).toEqual({ current: 3, total: 5, percent: 60 });
    expect(FIVE_STEPS).toHaveLength(5);
  });

  it('requires the identity fields and an exact slug reservation before leaving step 1', () => {
    const data = emptyOnboardingData();
    const empty = validateFiveStep(1, data, { phoneVerified: false, reservedSlug: '' });
    expect(empty.ok).toBe(false);
    expect(empty.firstField).toBe('owner_name');

    const ready = validData();
    const unreserved = validateFiveStep(1, ready, { phoneVerified: false, reservedSlug: '' });
    expect(unreserved.ok).toBe(false);
    expect(unreserved.firstField).toBe('venue_slug');

    const wrongSlug = validateFiveStep(1, ready, { phoneVerified: false, reservedSlug: 'other-venue' });
    expect(wrongSlug.ok).toBe(false);

    const reserved = validateFiveStep(1, ready, { phoneVerified: false, reservedSlug: 'green-arena' });
    expect(reserved.ok).toBe(true);
  });

  it('keeps phone and email gates on submission', () => {
    const data = validData();
    const phoneMissing = validateFiveStep(5, data, {
      phoneVerified: false,
      emailVerified: true,
      reservedSlug: 'green-arena',
    });
    expect(phoneMissing.ok).toBe(false);
    expect(phoneMissing.message).toContain('mobile');

    const emailMissing = validateFiveStep(5, data, {
      phoneVerified: true,
      emailVerified: false,
      reservedSlug: 'green-arena',
    });
    expect(emailMissing.ok).toBe(false);
    expect(emailMissing.message).toContain('email');

    const ready = validateFiveStep(5, data, {
      phoneVerified: true,
      emailVerified: true,
      reservedSlug: 'green-arena',
    });
    expect(ready.ok).toBe(true);
  });

  it('adds the email check to the review readiness list on step 1', () => {
    const data = validData();
    const checks = fiveStepReadiness(data, {
      phoneVerified: true,
      emailVerified: false,
      reservedSlug: 'green-arena',
    });
    expect(checks[0]).toMatchObject({ key: 'email', ok: false, step: 1 });
    expect(checks.every((check) => check.step >= 1 && check.step <= 5)).toBe(true);
  });
});
