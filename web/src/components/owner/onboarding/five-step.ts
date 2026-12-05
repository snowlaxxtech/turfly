import {
  clampWizardStep,
  readinessChecks,
  validatePublishReadiness,
  validateStep,
  type PublishContext,
  type ReadinessCheck,
  type StepValidationResult,
} from '@/lib/onboarding/steps';
import { VENUE_THEME_IDS } from '@/lib/venue-theme';
import type { OnboardingData } from './types';

/**
 * LOCAL CONTRACT ADAPTER - phase4/preview
 *
 * The canonical five-step model is being built in phase4/flow under
 * `@/lib/onboarding/five-step`. This module is the only place the onboarding UI
 * reads that model. When the canonical module lands, replace the implementations
 * below with re-exports or thin mappings; do not import the canonical module
 * directly from step components. Keeping this seam isolated makes the merge a
 * single-file change.
 *
 * Integration contract expected from `@/lib/onboarding/five-step`:
 * - `FIVE_STEPS` / `FIVE_STEP_COUNT` / `type FiveStepId` / `type FiveStepMeta`
 * - `clampFiveStep`, `fiveStepFromLegacyStep`, `legacyStepForFiveStep`
 * - `resolveFiveStep(payload, legacyStep)`, `fiveStepProgress(step)`
 * - `validateFiveStep(step, data, context)`, `fiveStepReadiness(data, context)`
 * - `validateIdentityBase(data)` and `type FiveStepPublishContext`
 *
 * Until then this adapter groups the existing eight-step payload, validation and
 * draft fields into five UI steps without changing server actions or schema.
 */

export const FIVE_STEP_IDS = ['identity', 'operations', 'presentation', 'template', 'review'] as const;

export type FiveStepId = (typeof FIVE_STEP_IDS)[number];

export interface FiveStepMeta {
  n: number;
  id: FiveStepId;
  label: string;
  title: string;
  body: string;
  /** Underlying eight-step validation steps owned by this screen. */
  legacySteps: readonly number[];
}

export const FIVE_STEPS: readonly FiveStepMeta[] = [
  {
    n: 1,
    id: 'identity',
    label: 'Identity & location',
    title: 'Who runs the venue, and where is it?',
    body: 'Business identity, venue basics, the confirmed map pin and your booking address.',
    legacySteps: [1, 2, 3, 4],
  },
  {
    n: 2,
    id: 'operations',
    label: 'Courts & pricing',
    title: 'Set up courts, timings and prices.',
    body: 'Sports, bookable courts, weekly hours, rates and the policies attached to every booking.',
    legacySteps: [5, 6],
  },
  {
    n: 3,
    id: 'presentation',
    label: 'Photos & branding',
    title: 'Show players the real venue.',
    body: 'Cover, gallery, logo, amenities, contact links and the words players read before booking.',
    legacySteps: [7],
  },
  {
    n: 4,
    id: 'template',
    label: 'Website template',
    title: 'Choose the look of your venue website.',
    body: 'Pick a template direction and check your real venue details in the live preview.',
    legacySteps: [],
  },
  {
    n: 5,
    id: 'review',
    label: 'Review & publish',
    title: 'Review the venue and submit it.',
    body: 'Check each section, accept the declarations and send the venue to the BookTurfly review queue.',
    legacySteps: [8],
  },
] as const;

export const FIVE_STEP_COUNT = FIVE_STEPS.length;

export interface FiveStepPublishContext extends PublishContext {
  /**
   * False only when the page server-side confirmed the login email is not
   * verified. Undefined means the caller did not supply the signal; do not block.
   */
  emailVerified?: boolean | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
}

export function isFiveStepId(value: unknown): value is FiveStepId {
  return typeof value === 'string' && (FIVE_STEP_IDS as readonly string[]).includes(value);
}

export function clampFiveStep(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return 1;
  return Math.max(1, Math.min(FIVE_STEP_COUNT, Math.floor(parsed)));
}

export function fiveStepFromLegacyStep(value: unknown): number {
  const legacy = clampWizardStep(value);
  if (legacy <= 4) return 1;
  if (legacy <= 6) return 2;
  if (legacy === 7) return 3;
  return 5;
}

/**
 * Resumes on the exact five-step screen. `_five_step` disambiguates the two
 * screens that share legacy step 7 (presentation and template).
 */
export function resolveFiveStep(payload: unknown, legacyStep: unknown): number {
  const stored = isRecord(payload) ? payload._five_step : undefined;
  if (isFiveStepId(stored)) {
    return clampFiveStep(FIVE_STEPS.find((step) => step.id === stored)?.n ?? 1);
  }
  return fiveStepFromLegacyStep(legacyStep);
}

export function legacyStepForFiveStep(value: unknown): number {
  const step = clampFiveStep(value);
  if (step === 1) return 4;
  if (step === 2) return 6;
  if (step === 3) return 7;
  if (step === 4) return 7;
  return 8;
}

export function fiveStepMeta(value: unknown): FiveStepMeta {
  return FIVE_STEPS[clampFiveStep(value) - 1];
}

export function fiveStepIdForStep(value: unknown): FiveStepId {
  return fiveStepMeta(value).id;
}

export function fiveStepProgress(value: unknown): { current: number; total: number; percent: number } {
  const current = clampFiveStep(value);
  return {
    current,
    total: FIVE_STEP_COUNT,
    percent: Math.round((current / FIVE_STEP_COUNT) * 100),
  };
}

/**
 * The identity screen creates the venue on the server. Reserve requires the
 * business, venue and location fields, but not a slug reservation yet.
 */
export function validateIdentityBase(data: unknown): StepValidationResult {
  for (const legacyStep of [1, 2, 3]) {
    const result = validateStep(legacyStep, data);
    if (!result.ok) return result;
  }
  return { ok: true };
}

function validateTemplateSelection(data: OnboardingData): StepValidationResult {
  const branding = isRecord(data.branding) ? data.branding : {};
  const theme = text(branding.theme) || 'field-green';
  if (!(VENUE_THEME_IDS as readonly string[]).includes(theme)) {
    return { ok: false, message: 'Choose a valid website template.', firstField: 'branding_theme' };
  }
  const accent = text(branding.accent).trim();
  if (accent && !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(accent)) {
    return { ok: false, message: 'Use a 3 or 6 digit hex accent colour, or leave it blank.', firstField: 'branding_accent' };
  }
  return { ok: true };
}

export function validateFiveStep(
  step: unknown,
  data: OnboardingData,
  context: FiveStepPublishContext,
): StepValidationResult {
  const safeStep = clampFiveStep(step);

  if (safeStep === 1) {
    const base = validateIdentityBase(data);
    if (!base.ok) return base;
    const slug = text(data.slug).trim();
    if (!context.reservedSlug || context.reservedSlug !== slug) {
      return {
        ok: false,
        message: 'Reserve this exact website address before continuing.',
        firstField: 'venue_slug',
      };
    }
    return { ok: true };
  }

  if (safeStep === 2) {
    for (const legacyStep of FIVE_STEPS[1].legacySteps) {
      const result = validateStep(legacyStep, data);
      if (!result.ok) return result;
    }
    return { ok: true };
  }

  if (safeStep === 3) {
    return validateStep(7, data);
  }

  if (safeStep === 4) {
    return validateTemplateSelection(data);
  }

  const publish = validatePublishReadiness(data, context);
  if (!publish.ok) return publish;
  if (context.emailVerified === false) {
    return {
      ok: false,
      message: 'Verify your login email before submitting. Open the verification link sent to your inbox.',
      firstField: 'verify-email',
    };
  }
  return { ok: true };
}

function legacyStepToFiveStep(legacyStep: number): number {
  if (legacyStep <= 4) return 1;
  if (legacyStep <= 6) return 2;
  if (legacyStep === 7) return 3;
  return 5;
}

export function fiveStepReadiness(data: OnboardingData, context: FiveStepPublishContext): ReadinessCheck[] {
  const checks: ReadinessCheck[] = [
    {
      key: 'email',
      label: 'Email verified',
      ok: context.emailVerified !== false,
      step: 1,
    },
    ...readinessChecks(data, context).map((check) => ({
      ...check,
      step: legacyStepToFiveStep(check.step),
    })),
  ];
  return checks;
}
