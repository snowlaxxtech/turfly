import {
  validateStep,
  type PublishContext,
  type ReadinessCheck,
  type StepValidationResult,
} from './steps';

export const FIVE_STEP_COUNT = 5;
export const FIVE_STEP_METADATA_VERSION = 1;
export const FIVE_STEP_AUTOSAVE_DEBOUNCE_MS = 1000;

export const FIVE_STEP_METADATA_KEYS = {
  step: '_five_step',
  version: '_five_step_version',
  savedAt: '_five_step_saved_at',
  legacyStep: '_wizard_step',
} as const;

export type FiveStepId = 'business' | 'venue' | 'courts' | 'website' | 'publish';

export interface FiveStepMeta {
  n: number;
  id: FiveStepId;
  label: string;
  title: string;
  body: string;
  legacySteps: readonly number[];
  dataKeys: readonly string[];
}

const ALL_DATA_KEYS = [
  'business',
  'venue',
  'slug',
  'sports',
  'courts',
  'hours',
  'pricing',
  'assets',
  'branding',
  'policies',
  'declarations',
] as const;

export const FIVE_STEPS: readonly FiveStepMeta[] = [
  {
    n: 1,
    id: 'business',
    label: 'Business',
    title: 'Start with your business.',
    body: 'Tell us who runs the venue so players know who they are booking with.',
    legacySteps: [1],
    dataKeys: ['business'],
  },
  {
    n: 2,
    id: 'venue',
    label: 'Venue & location',
    title: 'Show players where to play.',
    body: 'Add the venue profile, address and a confirmed map pin. We never guess a location.',
    legacySteps: [2, 3],
    dataKeys: ['venue'],
  },
  {
    n: 3,
    id: 'courts',
    label: 'Courts & pricing',
    title: 'Set your playing spaces and rates.',
    body: 'Add courts, weekly hours and the prices players will see. Totals are always recalculated on the server.',
    legacySteps: [5, 6],
    dataKeys: ['sports', 'courts', 'hours', 'pricing', 'policies'],
  },
  {
    n: 4,
    id: 'website',
    label: 'Website & photos',
    title: 'Make your booking page yours.',
    body: 'Reserve your BookTurfly address, add real photos and choose a theme. The preview uses the same theme tokens as your public site.',
    legacySteps: [4, 7],
    dataKeys: ['slug', 'assets', 'branding'],
  },
  {
    n: 5,
    id: 'publish',
    label: 'Review & publish',
    title: 'Review, agree and submit.',
    body: 'Check the public summary, confirm the declarations and submit the venue for review.',
    legacySteps: [8],
    dataKeys: [...ALL_DATA_KEYS],
  },
] as const;

const LEGACY_STEP_TO_FIVE_STEP: Readonly<Record<number, number>> = {
  1: 1,
  2: 2,
  3: 2,
  4: 4,
  5: 3,
  6: 3,
  7: 4,
  8: 5,
};

const READINESS_LABELS: Readonly<Record<FiveStepId, string>> = {
  business: 'Business profile',
  venue: 'Venue & map confirmed',
  courts: 'Courts, hours & pricing',
  website: 'Website address reserved',
  publish: 'Declarations & mobile verified',
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown): UnknownRecord {
  return isRecord(value) ? value : {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const raw = typeof value === 'number' ? value : String(value).trim();
  if (raw === '') return null;
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function clampLegacyStep(value: unknown): number {
  const parsed = numberValue(value);
  if (parsed === null) return 1;
  return Math.max(1, Math.min(8, Math.floor(parsed)));
}

function timestamp(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

export function isFiveStepId(value: unknown): value is FiveStepId {
  return FIVE_STEPS.some((step) => step.id === value);
}

export function clampFiveStep(value: unknown): number {
  const parsed = numberValue(value);
  if (parsed === null) return 1;
  return Math.max(1, Math.min(FIVE_STEP_COUNT, Math.floor(parsed)));
}

export function fiveStepMeta(step: unknown): FiveStepMeta {
  return FIVE_STEPS[clampFiveStep(step) - 1];
}

export function fiveStepId(step: unknown): FiveStepId {
  return fiveStepMeta(step).id;
}

export function mapLegacyStepToFiveStep(step: unknown): number {
  const legacyStep = clampLegacyStep(step);
  return LEGACY_STEP_TO_FIVE_STEP[legacyStep] ?? 1;
}

export function legacyStepsForFiveStep(step: unknown): readonly number[] {
  return fiveStepMeta(step).legacySteps;
}

export function fiveStepToLegacyStep(step: unknown): number {
  return fiveStepMeta(step).legacySteps[0] ?? 1;
}

export function fiveStepDataKeys(step: unknown): readonly string[] {
  return fiveStepMeta(step).dataKeys;
}

export interface FiveStepProgress {
  current: number;
  total: number;
  percent: number;
}

export function fiveStepProgress(step: unknown): FiveStepProgress {
  const current = clampFiveStep(step);
  return {
    current,
    total: FIVE_STEP_COUNT,
    percent: Math.round((current / FIVE_STEP_COUNT) * 100),
  };
}

export interface FiveStepAutosaveMetadata {
  _five_step: number;
  _five_step_version: number;
  _five_step_saved_at: string;
  _wizard_step: number;
}

export function fiveStepAutosaveMetadata(
  step: unknown,
  savedAt: Date | string = new Date(),
): FiveStepAutosaveMetadata {
  const safeStep = clampFiveStep(step);
  return {
    _five_step: safeStep,
    _five_step_version: FIVE_STEP_METADATA_VERSION,
    _five_step_saved_at: timestamp(savedAt),
    _wizard_step: fiveStepToLegacyStep(safeStep),
  };
}

export interface OnboardingDraftLike {
  current_step?: unknown;
  updated_at?: unknown;
  payload?: unknown;
}

export type FiveStepResumeSource =
  | 'five-step'
  | 'legacy-wizard'
  | 'draft-current-step'
  | 'default';

export interface FiveStepResumeState {
  step: number;
  stepId: FiveStepId;
  legacyStep: number;
  source: FiveStepResumeSource;
  savedAt: string | null;
  hasAutosaveMetadata: boolean;
  progress: FiveStepProgress;
}

export function fiveStepResumeState(
  draft: OnboardingDraftLike | null | undefined,
): FiveStepResumeState {
  const payload = record(draft?.payload);
  const persistedFiveStep = numberValue(payload._five_step);
  const persistedLegacyStep = numberValue(payload._wizard_step);
  const draftCurrentStep = numberValue(draft?.current_step);

  let step = 1;
  let source: FiveStepResumeSource = 'default';

  if (persistedFiveStep !== null) {
    step = clampFiveStep(persistedFiveStep);
    source = 'five-step';
  } else if (persistedLegacyStep !== null) {
    step = mapLegacyStepToFiveStep(persistedLegacyStep);
    source = 'legacy-wizard';
  } else if (draftCurrentStep !== null) {
    step = mapLegacyStepToFiveStep(draftCurrentStep);
    source = 'draft-current-step';
  }

  const savedAt = text(payload._five_step_saved_at) || text(draft?.updated_at) || null;

  return {
    step,
    stepId: fiveStepId(step),
    legacyStep: fiveStepToLegacyStep(step),
    source,
    savedAt,
    hasAutosaveMetadata: persistedFiveStep !== null || Boolean(text(payload._five_step_saved_at)),
    progress: fiveStepProgress(step),
  };
}

export interface FiveStepDraftWrite {
  step: number;
  stepId: FiveStepId;
  legacyStep: number;
  metadata: FiveStepAutosaveMetadata;
  payload: UnknownRecord;
}

export function buildFiveStepDraftPayload(
  existing: unknown,
  step: unknown,
  data: unknown,
  savedAt: Date | string = new Date(),
): FiveStepDraftWrite {
  const safeStep = clampFiveStep(step);
  const meta = fiveStepMeta(safeStep);
  const incoming = record(data);
  const merged: UnknownRecord = { ...record(existing) };

  for (const key of meta.dataKeys) {
    if (Object.prototype.hasOwnProperty.call(incoming, key)) {
      merged[key] = incoming[key];
    }
  }

  const metadata = fiveStepAutosaveMetadata(safeStep, savedAt);
  return {
    step: safeStep,
    stepId: meta.id,
    legacyStep: metadata._wizard_step,
    metadata,
    payload: { ...merged, ...metadata },
  };
}

export interface FiveStepDraftData {
  data: UnknownRecord;
  resume: FiveStepResumeState;
}

export function fiveStepDataFromDraft(
  draft: OnboardingDraftLike | null | undefined,
): FiveStepDraftData {
  const payload = record(draft?.payload);
  const data: UnknownRecord = {};

  for (const [key, value] of Object.entries(payload)) {
    if (!key.startsWith('_')) data[key] = value;
  }

  return { data, resume: fiveStepResumeState(draft) };
}

export interface FiveStepInitial {
  step: number;
  stepId: FiveStepId;
  legacyStep: number;
  progress: FiveStepProgress;
  resume: FiveStepResumeState;
  data: UnknownRecord;
  steps: readonly FiveStepMeta[];
  autosave: {
    debounceMs: number;
    version: number;
    metadataKeys: typeof FIVE_STEP_METADATA_KEYS;
  };
}

export function fiveStepInitialFromDraft(
  draft: OnboardingDraftLike | null | undefined,
): FiveStepInitial {
  const { data, resume } = fiveStepDataFromDraft(draft);
  return {
    step: resume.step,
    stepId: resume.stepId,
    legacyStep: resume.legacyStep,
    progress: resume.progress,
    resume,
    data,
    steps: FIVE_STEPS,
    autosave: {
      debounceMs: FIVE_STEP_AUTOSAVE_DEBOUNCE_MS,
      version: FIVE_STEP_METADATA_VERSION,
      metadataKeys: FIVE_STEP_METADATA_KEYS,
    },
  };
}

export interface FiveStepValidationResult extends StepValidationResult {
  legacyStep?: number;
}

export function validateFiveStep(step: unknown, data: unknown): FiveStepValidationResult {
  const safeStep = clampFiveStep(step);
  const meta = fiveStepMeta(safeStep);

  for (const legacyStep of meta.legacySteps) {
    const result = validateStep(legacyStep, data);
    if (!result.ok) {
      return { ...result, step: safeStep, legacyStep };
    }
  }

  return { ok: true };
}

export type FiveStepPublishContext = PublishContext;

export function validateFiveStepPublishReadiness(
  data: unknown,
  context: FiveStepPublishContext,
): FiveStepValidationResult {
  if (!context.phoneVerified) {
    return {
      ok: false,
      message: 'Verify your mobile number before submitting. Use the verify link to finish OTP verification.',
      firstField: 'verify-mobile',
    };
  }

  const source = record(data);
  const slug = text(source.slug).trim();
  if (!context.reservedSlug || context.reservedSlug !== slug) {
    return {
      ok: false,
      message: 'Reserve this exact website address before submitting.',
      firstField: 'venue_slug',
    };
  }

  for (let step = 1; step <= FIVE_STEP_COUNT; step += 1) {
    const result = validateFiveStep(step, source);
    if (!result.ok) {
      return {
        ...result,
        message: `Step ${step} (${fiveStepMeta(step).label}): ${result.message}`,
        step,
      };
    }
  }

  return { ok: true };
}

export interface FiveStepReadinessCheck extends ReadinessCheck {
  step: number;
}

export function fiveStepReadinessChecks(
  data: unknown,
  context: FiveStepPublishContext,
): FiveStepReadinessCheck[] {
  const source = record(data);
  const slug = text(source.slug).trim();

  return FIVE_STEPS.map((meta) => {
    let ok = validateFiveStep(meta.n, source).ok;
    if (meta.id === 'website') {
      ok = ok && Boolean(context.reservedSlug) && context.reservedSlug === slug;
    }
    if (meta.id === 'publish') {
      ok = ok && context.phoneVerified;
    }
    return {
      key: meta.id,
      label: READINESS_LABELS[meta.id],
      ok,
      step: meta.n,
    };
  });
}
