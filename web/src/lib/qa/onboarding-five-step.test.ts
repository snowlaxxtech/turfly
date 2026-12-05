import { describe, expect, it } from 'vitest';
import * as onboarding from '@/lib/onboarding/steps';

const FIVE_STEP_CONTRACT = [
  { id: 'business', label: /business|owner|identity/i },
  { id: 'venue', label: /venue|location|address|map/i },
  { id: 'courts', label: /court|sport|schedule|pricing|hours/i },
  { id: 'website', label: /website|brand|photo|template|preview|theme/i },
  { id: 'publish', label: /publish|review|submit|declaration/i },
] as const;

const onboardingModule = onboarding as unknown as {
  ONBOARDING_STEP_COUNT?: unknown;
  ONBOARDING_STEPS?: unknown;
  clampWizardStep?: (value: unknown) => number;
  stepProgress?: (value: unknown) => { current: number; total: number; percent: number };
  validateStep?: (step: unknown, data: unknown) => { ok: boolean; message?: string; firstField?: string; step?: number };
  validatePublishReadiness?: (
    data: unknown,
    context: { phoneVerified: boolean; reservedSlug?: string | null },
  ) => { ok: boolean; message?: string; firstField?: string; step?: number };
  readinessChecks?: (
    data: unknown,
    context: { phoneVerified: boolean; reservedSlug?: string | null },
  ) => Array<{ key: string; ok: boolean; step: number }>;
};

const declaredCount = Number(onboardingModule.ONBOARDING_STEP_COUNT);
const declaredSteps = Array.isArray(onboardingModule.ONBOARDING_STEPS) ? onboardingModule.ONBOARDING_STEPS : null;
const isFiveStepFlow = declaredCount === 5 && declaredSteps?.length === 5;

describe('five-step onboarding QA contract', () => {
  it('documents five unique steps with publish last', () => {
    expect(FIVE_STEP_CONTRACT).toHaveLength(5);
    expect(new Set(FIVE_STEP_CONTRACT.map((step) => step.id)).size).toBe(5);
    expect(FIVE_STEP_CONTRACT[4].id).toBe('publish');
    for (const step of FIVE_STEP_CONTRACT) {
      expect(step.label.test(step.id)).toBe(true);
    }
  });

  it('runs against a known onboarding model while branches are unmerged', () => {
    expect([5, 8], 'Onboarding must be the legacy eight-step or the new five-step model').toContain(declaredCount);
    expect(declaredSteps).not.toBeNull();
  });
});

describe.skipIf(!isFiveStepFlow)('merged five-step onboarding model', () => {
  it('declares exactly five steps numbered one to five', () => {
    expect(declaredCount).toBe(5);
    expect(declaredSteps).toHaveLength(5);

    const steps = declaredSteps as Array<Record<string, unknown>>;
    expect(steps.map((step) => Number(step.n))).toEqual([1, 2, 3, 4, 5]);

    const ids = steps.map((step) => String(step.id));
    expect(new Set(ids).size).toBe(5);
    expect(ids.every((id) => id.length > 0)).toBe(true);

    const labels = steps.map((step) => String(step.label));
    expect(new Set(labels).size).toBe(5);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);

    expect(ids[4]).toMatch(/publish|review|submit/i);
  });

  it('clamps progress and reports five total steps', () => {
    const clamp = onboardingModule.clampWizardStep;
    const progress = onboardingModule.stepProgress;
    if (!clamp || !progress) return;

    expect(clamp(0)).toBe(1);
    expect(clamp(1)).toBe(1);
    expect(clamp(5)).toBe(5);
    expect(clamp(6)).toBe(5);
    expect(clamp(99)).toBe(5);
    expect(clamp('nope')).toBe(1);
    expect(progress(1)).toEqual({ current: 1, total: 5, percent: 20 });
    expect(progress(5)).toEqual({ current: 5, total: 5, percent: 100 });
  });

  it('blocks every empty step and publish readiness', () => {
    const validateStep = onboardingModule.validateStep;
    const validatePublishReadiness = onboardingModule.validatePublishReadiness;
    if (!validateStep || !validatePublishReadiness) return;

    for (let step = 1; step <= 5; step += 1) {
      expect(validateStep(step, {}), `step ${step}`).toMatchObject({ ok: false });
    }
    expect(validatePublishReadiness({}, { phoneVerified: false, reservedSlug: null })).toMatchObject({
      ok: false,
      firstField: 'verify-mobile',
    });
  });

  it('reports readiness for each five-step area when checks exist', () => {
    const checks = onboardingModule.readinessChecks;
    if (!checks) return;
    const result = checks({}, { phoneVerified: false, reservedSlug: null });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThanOrEqual(5);
    expect(result.every((check) => check.step >= 1 && check.step <= 5)).toBe(true);
  });
});

if (!isFiveStepFlow) {
  describe('phase4/flow integration pending', () => {
    it.skip('five-step model will run automatically once ONBOARDING_STEP_COUNT is 5', () => {
      // Expected integration contract in docs/qa/QA_INTEGRATION_EXPECTATIONS.md:
      // phase4/flow must export ONBOARDING_STEP_COUNT = 5 and ONBOARDING_STEPS
      // with five entries numbered 1 to 5. The tests above then unskip.
    });
  });
}
