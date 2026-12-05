'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  saveOnboardingBusiness,
  saveOnboardingDraft,
  ensureOnboardingVenue,
  checkOnboardingSlug,
  reserveOnboardingSlug,
  finalizeOnboarding,
} from '@/app/owner/onboarding/actions';
import { ALLOWED_IMAGE_ACCEPT, MAX_IMAGE_UPLOAD_BYTES } from '@/lib/security/upload-client';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { isSlugValid } from '@/lib/slug';
import { normalizeSlugInput, type StepValidationResult } from '@/lib/onboarding/steps';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
} from 'lucide-react';
import { CourtsPricingStep } from './onboarding/CourtsPricingStep';
import { IdentityLocationStep } from './onboarding/IdentityLocationStep';
import { PhotosBrandingStep } from './onboarding/PhotosBrandingStep';
import { PreviewRail, PreviewSheetButton } from './onboarding/PreviewSurfaces';
import { ReviewPublishStep } from './onboarding/ReviewPublishStep';
import { SubmittedState } from './onboarding/SubmittedState';
import { TemplateStep } from './onboarding/TemplateStep';
import {
  DEFAULT_ASSETS,
  DEFAULT_BRANDING,
  DEFAULT_BUSINESS,
  DEFAULT_COURTS,
  DEFAULT_DECLARATIONS,
  DEFAULT_HOURS,
  DEFAULT_POLICIES,
  DEFAULT_PRICING,
  DEFAULT_VENUE,
  mergeRecord,
} from './onboarding/constants';
import {
  FIVE_STEPS,
  FIVE_STEP_COUNT,
  fiveStepIdForStep,
  fiveStepMeta,
  fiveStepProgress,
  fiveStepReadiness,
  legacyStepForFiveStep,
  resolveFiveStep,
  validateFiveStep,
  validateIdentityBase,
  type FiveStepPublishContext,
} from './onboarding/five-step';
import { templateIdFromData } from './onboarding/template-catalogue';
import type {
  OnboardingData,
  OnboardingSlugState,
  OnboardingWizardProps,
} from './onboarding/types';

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildInitialData(initial: OnboardingWizardProps['initial']): OnboardingData {
  const payload = isRecord(initial.payload) ? initial.payload : {};
  const payloadVenue = isRecord(payload.venue) ? payload.venue : {};
  const venue = initial.venue;
  const payloadSlug = typeof payload.slug === 'string' ? payload.slug : '';
  const venueSlug = venue?.slug && !String(venue.slug).startsWith('onb-') ? venue.slug : '';
  const payloadAssets = isRecord(payload.assets) ? payload.assets : {};

  return {
    business: mergeRecord(DEFAULT_BUSINESS, initial.business, payload.business),
    venue: mergeRecord(DEFAULT_VENUE, payloadVenue, {
      venue_name: payloadVenue.venue_name ?? venue?.name ?? '',
      lat: payloadVenue.lat ?? venue?.lat ?? '',
      lng: payloadVenue.lng ?? venue?.lng ?? '',
      google_maps_url: payloadVenue.google_maps_url ?? venue?.google_maps_url ?? '',
      google_business_url: payloadVenue.google_business_url ?? venue?.google_business_url ?? '',
      google_business_status: payloadVenue.google_business_status ?? venue?.google_business_status ?? 'not_sure',
      google_review_url: payloadVenue.google_review_url ?? initial.reviewUrl ?? '',
    }),
    slug: payloadSlug || venueSlug,
    sports: Array.isArray(payload.sports) ? payload.sports.filter((sport: unknown) => typeof sport === 'string') : [],
    courts:
      Array.isArray(payload.courts) && payload.courts.filter(isRecord).length > 0
        ? payload.courts.filter(isRecord)
        : DEFAULT_COURTS.map((court) => ({ ...court })),
    hours:
      Array.isArray(payload.hours) && payload.hours.filter(isRecord).length === 7
        ? payload.hours.filter(isRecord)
        : DEFAULT_HOURS.map((hour) => ({ ...hour })),
    pricing: mergeRecord(DEFAULT_PRICING, payload.pricing),
    assets: mergeRecord(DEFAULT_ASSETS, payloadAssets, {
      cover_image:
        typeof payloadAssets.cover_image === 'string' ? payloadAssets.cover_image : venue?.cover_image || '',
      logo_url: typeof payloadAssets.logo_url === 'string' ? payloadAssets.logo_url : venue?.logo_url || '',
      gallery_images: Array.isArray(payloadAssets.gallery_images)
        ? payloadAssets.gallery_images.filter((image: unknown) => typeof image === 'string')
        : Array.isArray(venue?.gallery_images)
          ? venue.gallery_images.filter((image: unknown) => typeof image === 'string')
          : [],
      amenities: Array.isArray(payloadAssets.amenities)
        ? payloadAssets.amenities.filter(isRecord)
        : Array.isArray(venue?.amenities)
          ? venue.amenities.filter(isRecord)
          : [],
    }),
    branding: mergeRecord(DEFAULT_BRANDING, payload.branding),
    policies: mergeRecord(DEFAULT_POLICIES, payload.policies, {
      payment_policy: payload.policies?.payment_policy ?? venue?.payment_policy ?? 'pay_at_venue',
      advance_percent: payload.policies?.advance_percent ?? venue?.advance_percent ?? 25,
    }),
    declarations: mergeRecord(DEFAULT_DECLARATIONS, payload.declarations),
  };
}

function draftPayloadFor(stepNumber: number, data: OnboardingData) {
  return { ...data, _five_step: fiveStepIdForStep(stepNumber) };
}

function persistDraft(stepNumber: number, data: OnboardingData) {
  return saveOnboardingDraft(legacyStepForFiveStep(stepNumber), draftPayloadFor(stepNumber, data));
}

export default function OnboardingWizard({ initial }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState(() => resolveFiveStep(initial.payload, initial.step));
  const [data, setData] = React.useState<OnboardingData>(() => buildInitialData(initial));
  const [venueId, setVenueId] = React.useState<string | null>(initial.venue?.id || null);
  const [saving, setSaving] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState('');
  const [error, setError] = React.useState('');
  const [slugState, setSlugState] = React.useState<OnboardingSlugState>({
    checking: false,
    available: null,
    suggestions: [],
    error: '',
  });
  const [slugCheckNonce, setSlugCheckNonce] = React.useState(0);
  const [reservedSlug, setReservedSlug] = React.useState<string>(() => {
    const venueSlug = initial.venue?.slug && !String(initial.venue.slug).startsWith('onb-') ? initial.venue.slug : '';
    const payloadSlug = typeof initial.payload?.slug === 'string' ? initial.payload.slug : '';
    return venueSlug && (!payloadSlug || payloadSlug === venueSlug) ? venueSlug : '';
  });
  const [reservingSlug, setReservingSlug] = React.useState(false);
  const [uploading, setUploading] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(initial.submitted);
  const [submittedSlug, setSubmittedSlug] = React.useState(() => {
    const venueSlug = initial.venue?.slug && !String(initial.venue.slug).startsWith('onb-') ? initial.venue.slug : '';
    return venueSlug || (typeof initial.payload?.slug === 'string' ? initial.payload.slug : '');
  });
  const [copied, setCopied] = React.useState(false);
  const [submitAttempted, setSubmitAttempted] = React.useState(false);
  const [phoneStatus, setPhoneStatus] = React.useState(initial.phone);

  const firstRender = React.useRef(true);
  const firstStepRender = React.useRef(true);
  const saveRequestId = React.useRef(0);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);

  const update = React.useCallback((group: string, patch: Record<string, any>) => {
    setData((prev) => ({ ...prev, [group]: { ...(prev as any)[group], ...patch } }));
    setError('');
  }, []);

  const updateSlug = React.useCallback((value: string) => {
    const slug = normalizeSlugInput(value);
    setData((prev) => ({ ...prev, slug }));
    setSlugState({ checking: false, available: null, suggestions: [], error: '' });
    setError('');
  }, []);

  const domainLabel = initial.rootDomain || 'turfly.in';
  const ownedVenueSlug =
    initial.venue?.slug && !String(initial.venue.slug).startsWith('onb-') ? initial.venue.slug : '';
  const previewUrl = data.slug ? `https://${data.slug}.${domainLabel}` : `https://your-venue.${domainLabel}`;
  const progress = fiveStepProgress(step);
  const meta = fiveStepMeta(step);
  const onlinePaymentsEnabled = Boolean(initial.onlinePaymentsEnabled);
  const selectedTemplateId = React.useMemo(() => templateIdFromData(data), [data]);

  const publishReadiness = React.useMemo(
    () =>
      validateFiveStep(5, data, {
        phoneVerified: phoneStatus.verified,
        emailVerified: initial.emailVerified,
        reservedSlug,
      }),
    [data, phoneStatus.verified, initial.emailVerified, reservedSlug],
  );
  const checks = React.useMemo(
    () =>
      fiveStepReadiness(data, {
        phoneVerified: phoneStatus.verified,
        emailVerified: initial.emailVerified,
        reservedSlug,
      }),
    [data, phoneStatus.verified, initial.emailVerified, reservedSlug],
  );

  React.useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  React.useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  // Debounced Supabase autosave: drafts survive refresh and can be resumed later.
  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (submitted || submitting) return;

    const timer = setTimeout(async () => {
      const requestId = ++saveRequestId.current;
      setSaving(true);
      setSaveError('');
      try {
        const res = await persistDraft(step, data);
        if (requestId !== saveRequestId.current) return;
        if (res?.error) {
          setSaveError(res.error);
          return;
        }
        if (res?.savedAt) setSavedAt(res.savedAt);
      } catch {
        if (requestId === saveRequestId.current) {
          setSaveError('Could not reach the server. Your changes are still on this device; retry saving.');
        }
      } finally {
        if (requestId === saveRequestId.current) setSaving(false);
      }
    }, 1000);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, step, submitted, submitting]);

  React.useEffect(() => {
    if (step !== 1) return;
    const slug = typeof data.slug === 'string' ? data.slug.trim() : '';
    if (!isSlugValid(slug)) {
      setSlugState({ checking: false, available: null, suggestions: [], error: '' });
      return;
    }
    if (reservedSlug && reservedSlug === slug) {
      setSlugState({ checking: false, available: true, suggestions: [], error: '' });
      return;
    }

    setSlugState((previous) => ({ ...previous, checking: true, error: '' }));
    const timer = setTimeout(async () => {
      try {
        const res = await checkOnboardingSlug(slug, data.venue?.city);
        if (res?.error) {
          setSlugState({ checking: false, available: null, suggestions: [], error: res.error });
          return;
        }
        const result = res?.result;
        setSlugState({
          checking: false,
          available: Boolean(result?.available),
          suggestions: Array.isArray(result?.suggestions) ? result.suggestions : [],
          error: '',
        });
      } catch {
        setSlugState({
          checking: false,
          available: null,
          suggestions: [],
          error: 'Could not check availability. Retry the check.',
        });
      }
    }, 500);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.slug, data.venue?.city, step, slugCheckNonce, reservedSlug]);

  function focusField(id?: string) {
    if (!id) return;
    window.setTimeout(() => {
      const element = document.getElementById(id);
      if (element instanceof HTMLElement) {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else {
        errorRef.current?.focus();
      }
    }, 60);
  }

  function showValidationError(result: StepValidationResult) {
    setError(result.message || 'Check this step before continuing.');
    focusField(result.firstField);
  }

  async function saveNow(): Promise<boolean> {
    const requestId = ++saveRequestId.current;
    setSaving(true);
    setSaveError('');
    try {
      const res = await persistDraft(step, data);
      if (requestId !== saveRequestId.current) return !res?.error;
      if (res?.error) {
        setSaveError(res.error);
        return false;
      }
      if (res?.savedAt) setSavedAt(res.savedAt);
      return true;
    } catch {
      if (requestId === saveRequestId.current) {
        setSaveError('Could not reach the server. Your changes are still on this device; retry saving.');
      }
      return false;
    } finally {
      if (requestId === saveRequestId.current) setSaving(false);
    }
  }

  async function next() {
    setError('');
    const context: FiveStepPublishContext = {
      phoneVerified: initial.phone.verified,
      emailVerified: initial.emailVerified,
      reservedSlug,
    };
    const result = validateFiveStep(step, data, context);
    if (!result.ok) {
      showValidationError(result);
      return;
    }
    if (!(await saveNow())) return;

    try {
      if (step === 1) {
        const businessRes = await saveOnboardingBusiness(data.business);
        if (businessRes?.error) {
          setError(businessRes.error);
          return;
        }
        const venueRes = await ensureOnboardingVenue(data.venue);
        if (venueRes?.error) {
          setError(venueRes.error);
          return;
        }
        if (venueRes?.venueId) setVenueId(venueRes.venueId);
      }
    } catch {
      setError('Could not save this step. Check your connection and retry.');
      return;
    }

    setStep((current) => Math.min(FIVE_STEP_COUNT, current + 1));
  }

  function back() {
    if (submitting) return;
    setError('');
    setStep((current) => Math.max(1, current - 1));
  }

  async function saveAndExit() {
    if (submitting) return;
    if (await saveNow()) router.push('/owner/dashboard');
  }

  async function submit() {
    setError('');
    setSubmitAttempted(true);
    if (!venueId) {
      setError('Complete the identity and location step before submitting the venue.');
      return;
    }
    const result = validateFiveStep(5, data, {
      phoneVerified: initial.phone.verified,
      emailVerified: initial.emailVerified,
      reservedSlug,
    });
    if (!result.ok) {
      setError(result.message || 'Complete the required steps before submitting.');
      focusField(result.firstField);
      return;
    }

    setSubmitting(true);
    try {
      const res = await finalizeOnboarding(data);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setSubmittedSlug(res?.slug || data.slug);
      setSubmitted(true);
      router.refresh();
    } catch {
      setError('Could not submit the venue. Your draft is saved; check your connection and retry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function reserve() {
    setError('');
    if (submitting) return;
    const base = validateIdentityBase(data);
    if (!base.ok) {
      showValidationError(base);
      return;
    }
    if (!isSlugValid(data.slug)) {
      setError('Choose a valid website address before reserving it.');
      focusField('venue_slug');
      return;
    }

    setReservingSlug(true);
    try {
      if (!(await saveNow())) return;

      const businessRes = await saveOnboardingBusiness(data.business);
      if (businessRes?.error) {
        setError(businessRes.error);
        return;
      }
      const venueRes = await ensureOnboardingVenue(data.venue);
      if (venueRes?.error) {
        setError(venueRes.error);
        return;
      }
      if (venueRes?.venueId) setVenueId(venueRes.venueId);

      const res = await reserveOnboardingSlug(data.slug);
      if (res?.error) {
        setError(res.error);
        const check = await checkOnboardingSlug(data.slug, data.venue?.city);
        if (check?.result) {
          setSlugState({
            checking: false,
            available: Boolean(check.result.available),
            suggestions: Array.isArray(check.result.suggestions) ? check.result.suggestions : [],
            error: '',
          });
        } else {
          setSlugState({
            checking: false,
            available: null,
            suggestions: [],
            error: check?.error || '',
          });
        }
        return;
      }
      if (res?.slug) {
        setData((prev) => ({ ...prev, slug: res.slug as string }));
        setReservedSlug(res.slug);
        setSlugState({ checking: false, available: true, suggestions: [], error: '' });
      }
    } catch {
      setError('Could not reserve the website address. Check your connection and retry.');
    } finally {
      setReservingSlug(false);
    }
  }

  async function copyPreview() {
    try {
      await navigator.clipboard.writeText(previewUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy the link. Select the URL and copy it manually.');
    }
  }

  function goToStep(target: number) {
    if (submitting) return;
    if (target > step) {
      setError('Complete this step to continue to later steps.');
      return;
    }
    setError('');
    setStep(target);
  }

  async function uploadFile(file: File, kind: 'cover' | 'gallery' | 'logo'): Promise<string | null> {
    setError('');
    if (!venueId) {
      setError('Complete the identity and location step first so photos can be linked to the venue.');
      return null;
    }
    if (!ALLOWED_IMAGE_ACCEPT.split(',').includes(file.type)) {
      setError('Use a JPEG, PNG, WebP or AVIF image. SVG and HTML are not allowed.');
      return null;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setError('Images must be 8 MB or smaller.');
      return null;
    }

    try {
      const body = new FormData();
      body.set('venue_id', venueId);
      body.set('kind', kind);
      body.set('file', file);
      const response = await fetch('/api/owner/uploads', { method: 'POST', body });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.url) {
        setError(result?.error || 'Upload failed. Try again.');
        return null;
      }
      return result.url as string;
    } catch {
      setError('Upload failed. Check your connection and try again.');
      return null;
    }
  }

  async function uploadCover(file: File) {
    setUploading('cover');
    const url = await uploadFile(file, 'cover');
    if (url) update('assets', { cover_image: url });
    setUploading('');
  }

  async function uploadLogo(file: File) {
    setUploading('logo');
    const url = await uploadFile(file, 'logo');
    if (url) update('assets', { logo_url: url });
    setUploading('');
  }

  async function uploadGallery(files: File[]) {
    const existing = Array.isArray(data.assets.gallery_images) ? data.assets.gallery_images.length : 0;
    const remaining = Math.max(0, 12 - existing);
    if (remaining === 0) {
      setError('The gallery is full. Remove a photo before adding another.');
      return;
    }
    setUploading('gallery');
    const urls: string[] = [];
    for (const file of files.slice(0, remaining)) {
      const url = await uploadFile(file, 'gallery');
      if (!url) break;
      urls.push(url);
    }
    if (urls.length) {
      setData((prev) => ({
        ...prev,
        assets: {
          ...prev.assets,
          gallery_images: [...(prev.assets.gallery_images || []), ...urls].slice(0, 12),
        },
      }));
    }
    setUploading('');
  }

  if (submitted) {
    return (
      <SubmittedState
        data={data}
        venueId={venueId}
        phone={initial.phone}
        email={initial.email}
        emailVerified={initial.emailVerified}
        domain={domainLabel}
        slug={submittedSlug || data.slug}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#onboarding-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-xs focus:font-bold focus:text-primary-foreground"
      >
        Skip to onboarding form
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <Link href="/owner/dashboard" className="flex min-h-11 items-center gap-2 font-display text-sm font-bold">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">T</span>
            <span className="hidden sm:inline">BookTurfly owner setup</span>
            <span className="sm:hidden">Setup</span>
          </Link>
          <div className="flex items-center gap-2">
            <span
              aria-live="polite"
              className={cn(
                'hidden items-center gap-1.5 text-[11px] font-semibold sm:inline-flex',
                saveError ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {saving ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving...
                </>
              ) : saveError ? (
                <>
                  <AlertCircle className="size-3.5" aria-hidden /> Not saved
                  <button type="button" onClick={saveNow} className="ml-1 underline">
                    Retry
                  </button>
                </>
              ) : savedAt ? (
                <>
                  <CheckCircle2 className="size-3.5 text-primary" aria-hidden /> Saved
                </>
              ) : (
                'Draft'
              )}
            </span>
            <PreviewSheetButton
              data={data}
              domain={domainLabel}
              templateId={selectedTemplateId}
              className="xl:hidden"
              compact
              label="Preview site"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={saveAndExit}
              disabled={saving || submitting}
              title={saving ? 'Saving your draft...' : submitting ? 'Submitting your venue...' : 'Save and return to the dashboard'}
            >
              <Save aria-hidden /> Save &amp; exit
            </Button>
          </div>
        </div>
      </header>

      <main
        id="onboarding-main"
        className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_340px] lg:py-10"
      >
        <aside className="hidden lg:block">
          <ol className="sticky top-24 space-y-1.5" aria-label="Onboarding steps">
            {FIVE_STEPS.map((item) => {
              const done = item.n < step;
              const current = item.n === step;
              const locked = item.n > step;
              return (
                <li key={item.n}>
                  <button
                    type="button"
                    onClick={() => goToStep(item.n)}
                    aria-current={current ? 'step' : undefined}
                    aria-disabled={locked || submitting ? true : undefined}
                    title={locked ? 'Complete the current step to enable this step.' : undefined}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                      current ? 'bg-primary/10 text-primary' : done ? 'text-foreground hover:bg-muted' : 'text-muted-foreground/60',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-full border text-[10px]',
                        current
                          ? 'border-primary bg-primary text-primary-foreground'
                          : done
                            ? 'border-primary/30 bg-primary/10 text-primary'
                            : 'border-border',
                      )}
                    >
                      {done ? <Check className="size-3" aria-hidden /> : item.n}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {locked ? <Lock className="size-3 shrink-0 text-muted-foreground/50" aria-hidden /> : null}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="sticky top-[350px] mt-6 rounded-xl border border-border bg-card p-3 text-[10px] leading-relaxed text-muted-foreground">
            <p className="font-bold text-foreground">Autosaved draft</p>
            Changes are stored in Supabase while you type. You can refresh or return later without losing valid data.
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-5 lg:hidden">
            <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
              <span>
                Step {progress.current} of {progress.total}
              </span>
              <span className="truncate">{meta.label}</span>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={1}
              aria-valuemax={FIVE_STEP_COUNT}
              aria-valuenow={progress.current}
              aria-valuetext={`Step ${progress.current} of ${progress.total}: ${meta.label}`}
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <div aria-live="polite" className="mt-2 flex items-center justify-between gap-2 text-[10px] font-semibold text-muted-foreground">
              <span>
                {saving ? 'Saving draft...' : saveError ? 'Draft not saved' : savedAt ? 'Draft saved' : 'Draft loaded'}
              </span>
              {saveError ? (
                <button type="button" onClick={saveNow} className="underline">
                  Retry save
                </button>
              ) : null}
            </div>
          </div>

          <div className="mb-5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
              Step {progress.current} of {progress.total}
            </p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 scroll-mt-24 font-display text-2xl font-bold tracking-tight text-foreground outline-none sm:text-3xl"
            >
              {meta.title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">{meta.body}</p>
          </div>

          {error ? (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              aria-live="assertive"
              className="mb-4 flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          ) : null}

          {saveError ? (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <AlertCircle className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">{saveError}</span>
              <Button type="button" variant="outline" size="sm" className="h-11" onClick={saveNow} disabled={saving}>
                {saving ? 'Retrying...' : 'Retry save'}
              </Button>
            </div>
          ) : null}

          <div className="min-w-0">
            {step === 1 ? (
              <IdentityLocationStep
                data={data}
                update={update}
                updateSlug={updateSlug}
                phone={phoneStatus}
                onPhoneVerified={(verifiedPhone) =>
                  setPhoneStatus({ verified: true, phone: verifiedPhone || phoneStatus.phone })
                }
                email={initial.email}
                emailVerified={initial.emailVerified}
                venueId={venueId}
                slugState={slugState}
                reservedSlug={reservedSlug}
                ownedSlug={ownedVenueSlug}
                reserve={reserve}
                reserving={reservingSlug}
                domain={domainLabel}
                previewUrl={previewUrl}
                copyPreview={copyPreview}
                copied={copied}
                retryCheck={() => setSlugCheckNonce((value) => value + 1)}
              />
            ) : null}
            {step === 2 ? (
              <CourtsPricingStep
                data={data}
                setData={setData}
                update={update}
                onlinePaymentsEnabled={onlinePaymentsEnabled}
                paymentAccountStatus={initial.paymentAccountStatus || null}
              />
            ) : null}
            {step === 3 ? (
              <PhotosBrandingStep
                data={data}
                setData={setData}
                update={update}
                uploadCover={uploadCover}
                uploadLogo={uploadLogo}
                uploadGallery={uploadGallery}
                uploading={uploading}
              />
            ) : null}
            {step === 4 ? (
              <TemplateStep data={data} update={update} domain={domainLabel} />
            ) : null}
            {step === 5 ? (
              <ReviewPublishStep
                data={data}
                update={update}
                checks={checks}
                readiness={publishReadiness}
                phone={phoneStatus}
                onPhoneVerified={(verifiedPhone) =>
                  setPhoneStatus({ verified: true, phone: verifiedPhone || phoneStatus.phone })
                }
                email={initial.email}
                emailVerified={initial.emailVerified}
                domain={domainLabel}
                venueId={venueId}
                onlinePaymentsEnabled={onlinePaymentsEnabled}
                paymentAccountStatus={initial.paymentAccountStatus || null}
                razorpayConnection={initial.razorpayConnection}
                razorpayOAuthConfigured={Boolean(initial.razorpayOAuthConfigured)}
                razorpayAggregatorAccount={initial.razorpayAggregatorAccount}
                razorpayAggregatorConfigured={Boolean(initial.razorpayAggregatorConfigured)}
                submitAttempted={submitAttempted}
                onFix={goToStep}
              />
            ) : null}
          </div>

          <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/95 py-3 backdrop-blur">
            <span id="back-disabled-reason" className="sr-only">
              You are on the first step.
            </span>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={back}
              disabled={step === 1 || submitting}
              aria-describedby={step === 1 ? 'back-disabled-reason' : undefined}
              title={step === 1 ? 'You are on the first step.' : 'Go back to the previous step'}
            >
              <ArrowLeft aria-hidden /> Back
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {step < FIVE_STEP_COUNT ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    onClick={saveNow}
                    disabled={saving || submitting}
                    title={saving ? 'Saving your draft...' : 'Save this step without leaving'}
                  >
                    <Save aria-hidden /> Save draft
                  </Button>
                  <Button
                    type="button"
                    variant="premium"
                    className="h-11"
                    onClick={next}
                    disabled={saving || submitting || Boolean(uploading) || reservingSlug}
                    title={
                      reservingSlug
                        ? 'Wait for the address reservation to finish.'
                        : uploading
                          ? 'Wait for the photo upload to finish.'
                          : saving
                            ? 'Saving your draft...'
                            : 'Save and continue to the next step'
                    }
                  >
                    Continue <ArrowRight aria-hidden />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={saveNow}
                    disabled={saving || submitting}
                    title={saving ? 'Saving your draft...' : 'Save your progress and stay on this step'}
                  >
                    <Save aria-hidden /> Save draft
                  </Button>
                  <Button
                    type="button"
                    variant="premium"
                    className="h-11"
                    onClick={submit}
                    loading={submitting}
                    disabled={submitting}
                    aria-describedby={!publishReadiness.ok ? 'submit-readiness-reason' : undefined}
                  >
                    {submitting ? 'Submitting...' : 'Submit for review'}
                  </Button>
                </>
              )}
            </div>
          </div>
          {step === FIVE_STEP_COUNT ? (
            <p
              id="submit-readiness-reason"
              className={cn(
                'mt-2 text-right text-[10px] font-semibold',
                publishReadiness.ok ? 'text-muted-foreground' : 'text-amber-700 dark:text-amber-300',
              )}
            >
              {publishReadiness.ok
                ? 'Submitting sends the venue to the BookTurfly review queue. It is not public until approved and entitled.'
                : publishReadiness.message}
            </p>
          ) : null}
          {step === 1 && (!initial.phone.verified || initial.emailVerified === false) ? (
            <p className="mt-2 text-right text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              You can prepare the draft now, but mobile and email verification are required before submission.
            </p>
          ) : null}
        </div>

        <PreviewRail data={data} domain={domainLabel} templateId={selectedTemplateId} />
      </main>
    </div>
  );
}

export type { OnboardingWizardProps } from './onboarding/types';
