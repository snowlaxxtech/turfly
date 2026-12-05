import { describe, expect, it } from 'vitest';
import {
  FIVE_STEP_COUNT,
  FIVE_STEP_METADATA_VERSION,
  FIVE_STEPS,
  buildFiveStepDraftPayload,
  clampFiveStep,
  fiveStepAutosaveMetadata,
  fiveStepDataFromDraft,
  fiveStepInitialFromDraft,
  fiveStepProgress,
  fiveStepReadinessChecks,
  fiveStepResumeState,
  fiveStepToLegacyStep,
  legacyStepsForFiveStep,
  mapLegacyStepToFiveStep,
  validateFiveStep,
  validateFiveStepPublishReadiness,
} from './five-step';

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
      amenities: [] as unknown[],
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

describe('five-step definitions', () => {
  it('defines exactly five ordered steps', () => {
    expect(FIVE_STEP_COUNT).toBe(5);
    expect(FIVE_STEPS).toHaveLength(5);
    expect(FIVE_STEPS.map((step) => step.n)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(FIVE_STEPS.map((step) => step.id)).size).toBe(5);
  });

  it('covers every legacy eight-step step exactly once', () => {
    const covered = FIVE_STEPS.flatMap((step) => step.legacySteps).sort((a, b) => a - b);
    expect(covered).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('five-step mapping', () => {
  it('maps legacy steps into the five-step model', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(mapLegacyStepToFiveStep)).toEqual([1, 2, 2, 4, 3, 3, 4, 5]);
    expect(mapLegacyStepToFiveStep(0)).toBe(1);
    expect(mapLegacyStepToFiveStep(99)).toBe(5);
  });

  it('maps each five-step step back to its legacy steps', () => {
    expect(legacyStepsForFiveStep(1)).toEqual([1]);
    expect(legacyStepsForFiveStep(2)).toEqual([2, 3]);
    expect(legacyStepsForFiveStep(3)).toEqual([5, 6]);
    expect(legacyStepsForFiveStep(4)).toEqual([4, 7]);
    expect(legacyStepsForFiveStep(5)).toEqual([8]);
    expect(fiveStepToLegacyStep(1)).toBe(1);
    expect(fiveStepToLegacyStep(3)).toBe(5);
    expect(fiveStepToLegacyStep(5)).toBe(8);
  });

  it('clamps five-step values', () => {
    expect(clampFiveStep(0)).toBe(1);
    expect(clampFiveStep('3')).toBe(3);
    expect(clampFiveStep(4.9)).toBe(4);
    expect(clampFiveStep(99)).toBe(5);
    expect(clampFiveStep('nope')).toBe(1);
  });
});

describe('five-step progress and resume metadata', () => {
  it('computes progress across five steps', () => {
    expect(fiveStepProgress(1)).toEqual({ current: 1, total: 5, percent: 20 });
    expect(fiveStepProgress(3)).toEqual({ current: 3, total: 5, percent: 60 });
    expect(fiveStepProgress(5)).toEqual({ current: 5, total: 5, percent: 100 });
    expect(fiveStepProgress(99)).toEqual({ current: 5, total: 5, percent: 100 });
  });

  it('writes versioned autosave metadata with a legacy resume point', () => {
    const savedAt = new Date('2026-11-12T10:00:00.000Z');
    expect(fiveStepAutosaveMetadata(3, savedAt)).toEqual({
      _five_step: 3,
      _five_step_version: FIVE_STEP_METADATA_VERSION,
      _five_step_saved_at: '2026-11-12T10:00:00.000Z',
      _wizard_step: 5,
    });
    expect(fiveStepAutosaveMetadata(0, savedAt)._five_step).toBe(1);
  });

  it('resumes from five-step metadata before legacy draft fields', () => {
    expect(
      fiveStepResumeState({
        current_step: 2,
        updated_at: '2026-11-11T00:00:00.000Z',
        payload: { _five_step: 4, _five_step_saved_at: '2026-11-12T00:00:00.000Z' },
      }),
    ).toMatchObject({
      step: 4,
      stepId: 'website',
      legacyStep: 4,
      source: 'five-step',
      savedAt: '2026-11-12T00:00:00.000Z',
      hasAutosaveMetadata: true,
    });
  });

  it('maps an existing eight-step draft into the five-step model', () => {
    expect(
      fiveStepResumeState({
        current_step: 6,
        updated_at: '2026-11-11T00:00:00.000Z',
        payload: { _wizard_step: 6 },
      }),
    ).toMatchObject({
      step: 3,
      stepId: 'courts',
      legacyStep: 5,
      source: 'legacy-wizard',
      savedAt: '2026-11-11T00:00:00.000Z',
      hasAutosaveMetadata: false,
    });
  });

  it('falls back to the database current step and then to step one', () => {
    expect(fiveStepResumeState({ current_step: 4, payload: {} })).toMatchObject({
      step: 4,
      stepId: 'website',
      source: 'draft-current-step',
      savedAt: null,
      hasAutosaveMetadata: false,
    });
    expect(fiveStepResumeState(null)).toMatchObject({
      step: 1,
      stepId: 'business',
      legacyStep: 1,
      source: 'default',
      savedAt: null,
      hasAutosaveMetadata: false,
    });
    expect(fiveStepResumeState({ current_step: 6, payload: { _five_step: 99 } })).toMatchObject({
      step: 5,
      stepId: 'publish',
    });
  });
});

describe('five-step draft mapping', () => {
  it('merges only the data owned by the current step and overwrites metadata', () => {
    const existing = {
      business: { business_name: 'Green Arena' },
      slug: 'old-address',
      _five_step: 2,
      _five_step_saved_at: 'old',
    };
    const write = buildFiveStepDraftPayload(
      existing,
      3,
      {
        courts: [{ name: 'Court 1' }],
        pricing: { weekday_paise: 80000 },
        declarations: { accurate: true },
        _five_step: 1,
        _wizard_step: 1,
      },
      new Date('2026-11-12T12:00:00.000Z'),
    );

    expect(write.step).toBe(3);
    expect(write.stepId).toBe('courts');
    expect(write.legacyStep).toBe(5);
    expect(write.payload.business).toEqual(existing.business);
    expect(write.payload.slug).toBe('old-address');
    expect(write.payload.courts).toEqual([{ name: 'Court 1' }]);
    expect(write.payload.pricing).toEqual({ weekday_paise: 80000 });
    expect(write.payload.declarations).toBeUndefined();
    expect(write.payload._five_step).toBe(3);
    expect(write.payload._five_step_saved_at).toBe('2026-11-12T12:00:00.000Z');
    expect(write.payload._wizard_step).toBe(5);
  });

  it('lets the review step save the full draft before submission', () => {
    const write = buildFiveStepDraftPayload(
      {},
      5,
      {
        declarations: { accurate: true, photo_rights: true, terms: true },
        pricing: { weekday_paise: 80000 },
      },
      new Date('2026-11-12T12:00:00.000Z'),
    );

    expect(write.payload.declarations).toEqual({ accurate: true, photo_rights: true, terms: true });
    expect(write.payload.pricing).toEqual({ weekday_paise: 80000 });
    expect(write.payload._wizard_step).toBe(8);
  });

  it('strips draft metadata before handing data to the wizard', () => {
    const { data, resume } = fiveStepDataFromDraft({
      current_step: 2,
      updated_at: '2026-11-12T12:00:00.000Z',
      payload: {
        business: { business_name: 'Green Arena' },
        venue: { venue_name: 'Green Arena Vasai' },
        _five_step: 2,
        _five_step_saved_at: '2026-11-12T12:00:00.000Z',
        _wizard_step: 3,
      },
    });

    expect(data).toEqual({
      business: { business_name: 'Green Arena' },
      venue: { venue_name: 'Green Arena Vasai' },
    });
    expect(resume.step).toBe(2);
  });

  it('exposes the five-step UI contract', () => {
    const initial = fiveStepInitialFromDraft({
      current_step: 3,
      payload: {
        business: { business_name: 'Green Arena' },
        _five_step: 2,
        _five_step_saved_at: '2026-11-12T12:00:00.000Z',
      },
    });

    expect(initial.step).toBe(2);
    expect(initial.stepId).toBe('venue');
    expect(initial.legacyStep).toBe(2);
    expect(initial.steps).toBe(FIVE_STEPS);
    expect(initial.progress).toEqual({ current: 2, total: 5, percent: 40 });
    expect(initial.autosave.metadataKeys.step).toBe('_five_step');
    expect(initial.autosave.version).toBe(FIVE_STEP_METADATA_VERSION);
    expect(initial.resume.source).toBe('five-step');
  });
});

describe('five-step validation', () => {
  it('accepts a complete draft at every five-step step', () => {
    const data = validData();
    for (let step = 1; step <= FIVE_STEP_COUNT; step += 1) {
      expect(validateFiveStep(step, data), `step ${step}`).toEqual({ ok: true });
    }
  });

  it('aggregates venue basics and location into step two', () => {
    const data = validData();
    data.venue.address_line = '';
    expect(validateFiveStep(2, data)).toMatchObject({
      ok: false,
      step: 2,
      legacyStep: 3,
      firstField: 'venue_address_line',
    });
  });

  it('aggregates courts and pricing into step three', () => {
    const data = validData();
    data.pricing.weekday_paise = 4000;
    expect(validateFiveStep(3, data)).toMatchObject({
      ok: false,
      step: 3,
      legacyStep: 6,
      firstField: 'pricing_weekday',
    });
  });

  it('aggregates website address and branding into step four', () => {
    const data = validData();
    data.assets.cover_image = '';
    expect(validateFiveStep(4, data)).toMatchObject({
      ok: false,
      step: 4,
      legacyStep: 7,
      firstField: 'assets_cover_image',
    });
  });

  it('requires every declaration in step five', () => {
    const data = validData();
    data.declarations.photo_rights = false;
    expect(validateFiveStep(5, data)).toMatchObject({
      ok: false,
      step: 5,
      legacyStep: 8,
      firstField: 'declaration_photo_rights',
    });
  });
});

describe('five-step publish readiness', () => {
  it('keeps mobile verification and slug reservation as hard gates', () => {
    const data = validData();
    expect(
      validateFiveStepPublishReadiness(data, { phoneVerified: false, reservedSlug: 'green-arena' }),
    ).toMatchObject({ ok: false, firstField: 'verify-mobile' });
    expect(
      validateFiveStepPublishReadiness(data, { phoneVerified: true, reservedSlug: 'other' }),
    ).toMatchObject({ ok: false, firstField: 'venue_slug' });
  });

  it('blocks publish when any five-step step is incomplete', () => {
    const data = validData();
    data.policies.cancellation_hours = 999;
    expect(
      validateFiveStepPublishReadiness(data, { phoneVerified: true, reservedSlug: 'green-arena' }),
    ).toMatchObject({ ok: false, step: 3, legacyStep: 6, firstField: 'policies_cancellation_hours' });
  });

  it('passes when every gate is satisfied', () => {
    expect(
      validateFiveStepPublishReadiness(validData(), {
        phoneVerified: true,
        reservedSlug: 'green-arena',
      }),
    ).toEqual({ ok: true });
  });

  it('reports exactly one readiness check per five-step step', () => {
    const checks = fiveStepReadinessChecks(validData(), {
      phoneVerified: true,
      reservedSlug: 'green-arena',
    });
    expect(checks).toHaveLength(5);
    expect(checks.every((check) => check.ok)).toBe(true);

    const mismatch = fiveStepReadinessChecks(validData(), {
      phoneVerified: true,
      reservedSlug: 'other',
    });
    expect(mismatch.find((check) => check.key === 'website')).toMatchObject({ ok: false, step: 4 });

    const unverified = fiveStepReadinessChecks(validData(), {
      phoneVerified: false,
      reservedSlug: 'green-arena',
    });
    expect(unverified.find((check) => check.key === 'publish')).toMatchObject({ ok: false, step: 5 });
  });
});
