'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Instagram,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Monitor,
  Palette,
  Plus,
  Rocket,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { VenueTemplateRenderer } from '@/components/venue-templates/VenueTemplateRenderer';
import {
  VENUE_ACCENT_SWATCHES,
  VENUE_ARCHETYPES,
  VENUE_ARCHETYPE_IDS,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';
import type { VenueTemplateData } from '@/components/venue-templates/shared/TemplateChrome';
import { cn } from '@/lib/utils';

const DRAFT_STORAGE_KEY = 'turfly.live_onboarding_draft.v1';

const CITY_CHIPS = [
  { city: 'Bhiwandi', state: 'Maharashtra' },
  { city: 'Thane', state: 'Maharashtra' },
  { city: 'Mumbai', state: 'Maharashtra' },
  { city: 'Pune', state: 'Maharashtra' },
  { city: 'Bengaluru', state: 'Karnataka' },
];

const SPORT_OPTIONS = [
  { slug: 'box-cricket', label: 'Box Cricket' },
  { slug: 'football-5', label: 'Football 5v5' },
  { slug: 'football-7', label: 'Football 7v7' },
  { slug: 'badminton', label: 'Badminton' },
  { slug: 'pickleball', label: 'Pickleball' },
];

const FACILITY_OPTIONS = [
  'Floodlights',
  'Parking',
  'Drinking Water',
  'Washroom',
  'Covered Roof',
];

interface OnboardingDraft {
  step: 1 | 2 | 3 | 4;
  name: string;
  locality: string;
  city: string;
  state: string;
  sports: string[];
  startingPriceRupees: number;
  weekendPriceRupees: number;
  templateId: VenueArchetypeId;
  accentColor: string;
  courtsCount: number;
  openTime: string;
  closeTime: string;
  groundSize: string;
  roofHeight: string;
  turfSurface: string;
  facilities: string[];
  slug: string;
}

const DEFAULT_DRAFT: OnboardingDraft = {
  step: 1,
  name: '',
  locality: '',
  city: 'Thane',
  state: 'Maharashtra',
  sports: ['box-cricket', 'football-5'],
  startingPriceRupees: 800,
  weekendPriceRupees: 1000,
  templateId: 'floodlight-pro',
  accentColor: '#10B981',
  courtsCount: 1,
  openTime: '06:00',
  closeTime: '23:00',
  groundSize: '90x50 ft',
  roofHeight: '35 ft',
  turfSurface: 'FIFA 50mm',
  facilities: ['Floodlights', 'Parking', 'Drinking Water'],
  slug: '',
};

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

export function LivePreviewOnboarding({
  initialStep,
  initialTemplate,
}: {
  initialStep?: number;
  initialTemplate?: VenueArchetypeId;
}) {
  const [draft, setDraft] = React.useState<OnboardingDraft>(DEFAULT_DRAFT);
  const [hydrated, setHydrated] = React.useState(false);
  const [viewport, setViewport] = React.useState<'mobile' | 'desktop'>('desktop');

  const [slugStatus, setSlugStatus] = React.useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [authMode, setAuthMode] = React.useState<'signup' | 'login'>('signup');
  const [authEmail, setAuthEmail] = React.useState('');
  const [authPassword, setAuthPassword] = React.useState('');
  const [authName, setAuthName] = React.useState('');
  const [authBusy, setAuthBusy] = React.useState(false);
  const [authMessage, setAuthMessage] = React.useState<string | null>(null);

  const [publishing, setPublishing] = React.useState(false);
  const [publishError, setPublishError] = React.useState<string | null>(null);
  const [publishedResult, setPublishedResult] = React.useState<{
    venueId: string;
    slug: string;
    subdomainUrl: string;
    dashboardUrl: string;
  } | null>(null);

  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      const templateStep =
        initialTemplate && VENUE_ARCHETYPES[initialTemplate]
          ? {
              templateId: initialTemplate,
              accentColor: VENUE_ARCHETYPES[initialTemplate].defaultAccent,
              step: (initialStep && initialStep >= 1 && initialStep <= 4 ? initialStep : 2) as 1 | 2 | 3 | 4,
            }
          : {};
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
        setDraft((prev) => ({
          ...prev,
          ...parsed,
          ...templateStep,
          step:
            templateStep.step ??
            (initialStep && initialStep >= 1 && initialStep <= 4
              ? (initialStep as 1 | 2 | 3 | 4)
              : parsed.step || 1),
        }));
      } else {
        setDraft((prev) => ({
          ...prev,
          ...templateStep,
          step:
            templateStep.step ??
            (initialStep && initialStep >= 1 && initialStep <= 4 ? (initialStep as 1 | 2 | 3 | 4) : 1),
        }));
      }
    } catch {
      // Ignore malformed storage.
    }
    setHydrated(true);
  }, [initialStep, initialTemplate]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore quota errors.
    }
  }, [draft, hydrated]);

  React.useEffect(() => {
    let cancelled = false;
    void fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { authenticated?: boolean; email?: string | null } | null) => {
        if (!cancelled && payload?.authenticated) {
          setUserEmail(payload.email ?? null);
        }
      })
      .catch(() => {
        /* ignore offline state */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resolvedSlug = draft.slug || slugifyName(draft.name) || 'my-turf';

  React.useEffect(() => {
    if (draft.step !== 4 || !resolvedSlug || resolvedSlug.length < 3) return;
    let cancelled = false;
    setSlugStatus({ checking: true, available: null, reason: null });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/public/slug-available?slug=${encodeURIComponent(resolvedSlug)}`
        );
        const json = (await res.json()) as {
          available?: boolean;
          reason?: string | null;
        };
        if (!cancelled) {
          setSlugStatus({
            checking: false,
            available: Boolean(json.available),
            reason: json.reason || null,
          });
        }
      } catch {
        if (!cancelled) {
          setSlugStatus({ checking: false, available: null, reason: 'Could not verify slug right now.' });
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft.step, resolvedSlug]);

  const previewData: VenueTemplateData = React.useMemo(() => {
    const name = draft.name.trim() || 'Green Lane Arena';
    return {
      id: 'preview-venue',
      slug: resolvedSlug,
      name,
      locality: draft.locality.trim() || 'Vartak Nagar',
      city: draft.city.trim() || 'Thane',
      address: [draft.locality.trim() || 'Near Main Road', draft.city.trim() || 'Thane'].join(', '),
      sports: draft.sports.length > 0 ? draft.sports : ['box-cricket'],
      facilities: draft.facilities,
      startingPriceRupees: draft.startingPriceRupees || 800,
      weekendPriceRupees: draft.weekendPriceRupees || 1000,
      courts: Array.from({ length: draft.courtsCount }).map((_, idx) => ({
        id: `court-${idx + 1}`,
        name: `Court ${idx + 1}`,
        sports: draft.sports,
        durationMinutes: 60,
      })),
      galleryImages: [],
      isVerified: false,
      offers: [],
      reviews: [],
      faq: [],
      proSpecs: {
        groundSize: draft.groundSize,
        roofHeight: draft.roofHeight,
        turfSurface: draft.turfSurface,
      },
      preview: true,
      templateId: draft.templateId,
      accentColor: draft.accentColor,
      venueUrl: `https://${resolvedSlug}.bookturfly.in`,
    };
  }, [draft, resolvedSlug]);

  const toggleSport = (slug: string) => {
    setDraft((prev) => {
      const exists = prev.sports.includes(slug);
      if (exists && prev.sports.length === 1) return prev;
      return {
        ...prev,
        sports: exists ? prev.sports.filter((s) => s !== slug) : [...prev.sports, slug],
      };
    });
  };

  const toggleFacility = (label: string) => {
    setDraft((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(label)
        ? prev.facilities.filter((f) => f !== label)
        : [...prev.facilities, label],
    }));
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked.
    }
  };

  async function handleInlineAuth(event: React.FormEvent) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          authMode === 'login'
            ? {
                mode: 'login',
                email: authEmail.trim(),
                password: authPassword,
              }
            : {
                mode: 'signup',
                email: authEmail.trim(),
                password: authPassword,
                fullName: authName.trim() || 'Turf Owner',
                next: '/get-started?step=4',
              }
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        email?: string | null;
        pendingConfirmation?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setAuthMessage(data.error || 'Could not sign in right now. Try again.');
        return;
      }
      if (data.authenticated) {
        setUserEmail(data.email ?? authEmail.trim());
      } else if (data.pendingConfirmation) {
        setAuthMessage(
          'Check your email to confirm your account, or switch to Sign In if you already registered.'
        );
      }
    } catch {
      setAuthMessage('Network error while authenticating. Try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleGoogleAuth() {
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'google',
          next: '/get-started?step=4',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setAuthMessage(data.error || 'Google sign-in could not be started.');
        setAuthBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setAuthMessage('Could not reach authentication service.');
      setAuthBusy(false);
    }
  }

  async function handlePublishVenue() {
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch('/api/v1/owner/onboarding/quick-launch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: draft.name.trim() || 'My Sports Turf',
          slug: resolvedSlug,
          locality: draft.locality.trim() || draft.city.trim(),
          city: draft.city.trim() || 'Mumbai',
          state: draft.state.trim() || 'Maharashtra',
          sports: draft.sports,
          startingPriceRupees: draft.startingPriceRupees || 800,
          weekendPriceRupees: draft.weekendPriceRupees || 1000,
          templateId: draft.templateId,
          accentColor: draft.accentColor,
          courtsCount: draft.courtsCount,
          openTime: draft.openTime,
          closeTime: draft.closeTime,
          groundSize: draft.groundSize,
          roofHeight: draft.roofHeight,
          turfSurface: draft.turfSurface,
          facilities: draft.facilities,
        }),
      });
      const json = (await res.json()) as {
        data?: { venueId: string; slug: string; subdomainUrl: string; dashboardUrl: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setPublishError(
          json.error?.message ||
            (res.status === 409
              ? 'That subdomain was just claimed. Pick another short name.'
              : 'Could not save venue draft right now. Please try again.')
        );
        return;
      }
      setPublishedResult(json.data);
    } catch {
      setPublishError('Network error while creating your venue draft.');
    } finally {
      setPublishing(false);
    }
  }

  if (publishedResult) {
    const waTestHref = `https://wa.me/?text=${encodeURIComponent(
      `Check live slots & book ${draft.name || resolvedSlug} directly at 0% commission: ${publishedResult.subdomainUrl}`
    )}`;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <div className="rounded-3xl border border-primary/25 bg-card p-6 shadow-sm sm:p-8">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Rocket className="size-7" aria-hidden />
          </div>
          <h1 className="mt-5 text-center font-display text-3xl font-bold tracking-tight">
            Launch Checklist Ready
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Your draft venue and template are saved at{' '}
            <span className="font-mono font-bold text-foreground">{publishedResult.subdomainUrl}</span>.
          </p>

          <div className="mt-7 space-y-3">
            <button
              type="button"
              onClick={() => void copyText('gbp', publishedResult.subdomainUrl)}
              className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-border bg-background px-4 py-3 text-left transition-colors hover:border-primary/50"
            >
              <span className="flex items-center gap-3">
                <Globe className="size-5 text-primary" aria-hidden />
                <span>
                  <span className="block text-sm font-bold">Copy Google Business Profile Booking URL</span>
                  <span className="block text-xs text-muted-foreground">{publishedResult.subdomainUrl}</span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                {copiedKey === 'gbp' ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copiedKey === 'gbp' ? 'Copied' : 'Copy'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void copyText('ig', publishedResult.subdomainUrl)}
              className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-border bg-background px-4 py-3 text-left transition-colors hover:border-primary/50"
            >
              <span className="flex items-center gap-3">
                <Instagram className="size-5 text-primary" aria-hidden />
                <span>
                  <span className="block text-sm font-bold">Copy Instagram Bio Link</span>
                  <span className="block text-xs text-muted-foreground">Paste in Bio -&gt; Links on Instagram</span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                {copiedKey === 'ig' ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copiedKey === 'ig' ? 'Copied' : 'Copy'}
              </span>
            </button>

            <a
              href={waTestHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-[#16A34A] px-4 py-3 text-white transition-opacity hover:opacity-95"
            >
              <span className="flex items-center gap-3">
                <MessageCircle className="size-5" aria-hidden />
                <span>
                  <span className="block text-sm font-bold">Send test WhatsApp booking card</span>
                  <span className="block text-xs text-white/80">Preview what captains share in team groups</span>
                </span>
              </span>
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>

          <div className="mt-7 flex flex-wrap gap-3 border-t border-border pt-6">
            <Link
              href={publishedResult.dashboardUrl}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              Open Venue Console &amp; Razorpay Setup <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href={`/t/${publishedResult.slug}`}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold"
            >
              Preview Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3.5" aria-hidden />
            Try before login - No signup required to preview
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Build your turf booking site in 60 seconds.
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, step: num as 1 | 2 | 3 | 4 }))}
              className={cn(
                'flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                draft.step === num
                  ? 'border-primary bg-primary text-primary-foreground'
                  : draft.step > num
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground'
              )}
            >
              <span>{num}</span>
              <span className="hidden sm:inline">
                {num === 1 ? 'Basics' : num === 2 ? 'Templates' : num === 3 ? 'Specs' : 'Publish'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {draft.step === 1 ? (
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5 rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div>
              <Label htmlFor="ob-name">Turf / Venue Name</Label>
              <Input
                id="ob-name"
                value={draft.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    name,
                    slug: prev.slug || slugifyName(name),
                  }));
                }}
                placeholder="e.g. Green Lane Arena"
                className="mt-1.5 h-12"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-locality">Area / Locality</Label>
                <Input
                  id="ob-locality"
                  value={draft.locality}
                  onChange={(e) => setDraft((prev) => ({ ...prev, locality: e.target.value }))}
                  placeholder="e.g. Vartak Nagar"
                  className="mt-1.5 h-12"
                />
              </div>
              <div>
                <Label htmlFor="ob-city">City</Label>
                <Input
                  id="ob-city"
                  value={draft.city}
                  onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="Thane"
                  className="mt-1.5 h-12"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CITY_CHIPS.map((c) => (
                <button
                  key={c.city}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, city: c.city, state: c.state }))}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                    draft.city === c.city
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {c.city}
                </button>
              ))}
            </div>

            <div>
              <Label>Primary Sports</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {SPORT_OPTIONS.map((sport) => {
                  const active = draft.sports.includes(sport.slug);
                  return (
                    <button
                      key={sport.slug}
                      type="button"
                      onClick={() => toggleSport(sport.slug)}
                      className={cn(
                        'min-h-10 rounded-full border px-4 text-xs font-bold transition-colors',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:border-primary/40'
                      )}
                    >
                      {sport.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="ob-price">Starting Hourly Price (INR)</Label>
              <div className="mt-1.5 flex h-12 items-center rounded-lg border border-input bg-background px-3">
                <span className="mr-1.5 font-bold text-muted-foreground">₹</span>
                <input
                  id="ob-price"
                  type="number"
                  min={100}
                  max={50000}
                  value={draft.startingPriceRupees}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      startingPriceRupees: Number(e.target.value) || 800,
                      weekendPriceRupees: Math.round((Number(e.target.value) || 800) * 1.25),
                    }))
                  }
                  className="h-full w-full bg-transparent text-sm font-bold tabular-nums outline-none"
                />
                <span className="text-xs text-muted-foreground">/ hr</span>
              </div>
            </div>

            <Button
              type="button"
              variant="premium"
              size="lg"
              className="w-full"
              onClick={() => setDraft((prev) => ({ ...prev, step: 2 }))}
            >
              Preview My 8 Website Templates <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-border bg-[#090D16] p-6 text-white sm:p-8">
            <div>
              <span className="rounded-full bg-[#10B981]/20 px-3 py-1 text-[11px] font-bold text-[#10B981]">
                Instant Preview
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold">
                {draft.name.trim() || 'Your Turf Name Here'}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/60">
                <MapPin className="size-3.5 text-[#10B981]" aria-hidden />
                {[draft.locality.trim() || 'Locality', draft.city || 'Thane'].join(', ')}
              </p>
              <p className="mt-4 text-sm text-white/75">
                Next, see your exact venue rendered live across all 8 BookTurfly templates - from Floodlight Pro dark glassmorphism to Express Mobile App Sheet - before creating any account.
              </p>
            </div>
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/80">
              <p className="font-bold text-[#10B981]">Preview URL</p>
              <p className="mt-1 font-mono">{resolvedSlug}.bookturfly.in</p>
            </div>
          </div>
        </div>
      ) : null}

      {draft.step === 2 ? (
        <div className="space-y-6">
          <div className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold">Pick your venue archetype</h2>
                <p className="text-xs text-muted-foreground">
                  Every template adapts structurally to your turf name, area, sports, and prices.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  className={cn(
                    'inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold',
                    viewport === 'desktop' ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                  )}
                >
                  <Monitor className="size-3.5" aria-hidden /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  className={cn(
                    'inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold',
                    viewport === 'mobile' ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                  )}
                >
                  <Smartphone className="size-3.5" aria-hidden /> Mobile
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {VENUE_ARCHETYPE_IDS.map((id) => {
                const item = VENUE_ARCHETYPES[id];
                const active = draft.templateId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        templateId: id,
                        accentColor: item.defaultAccent,
                      }))
                    }
                    className={cn(
                      'rounded-xl border p-3 text-left transition-all',
                      active
                        ? 'border-primary bg-primary/[0.08] ring-1 ring-primary'
                        : 'border-border bg-background hover:border-primary/40'
                    )}
                  >
                    <p className="text-xs font-bold text-foreground">{item.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">{item.subtitle}</p>
                    <p className="mt-1 text-[10px] font-semibold text-primary">{item.layoutTag}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <Palette className="size-3.5" aria-hidden /> Accent:
                </span>
                {VENUE_ACCENT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={swatch.label}
                    onClick={() => setDraft((prev) => ({ ...prev, accentColor: swatch.hex }))}
                    className={cn(
                      'size-8 rounded-full border-2 transition-transform',
                      draft.accentColor.toLowerCase() === swatch.hex.toLowerCase()
                        ? 'scale-110 border-foreground ring-2 ring-primary/40'
                        : 'border-white/50'
                    )}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDraft((prev) => ({ ...prev, step: 1 }))}
                >
                  <ArrowLeft className="size-4" aria-hidden /> Back
                </Button>
                <Button
                  type="button"
                  variant="premium"
                  onClick={() => setDraft((prev) => ({ ...prev, step: 3 }))}
                >
                  Courts &amp; Specs <ArrowRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-border bg-muted/40 p-2 sm:p-4">
            <div
              className={cn(
                'mx-auto max-h-[680px] overflow-y-auto rounded-2xl border border-border shadow-xl transition-all',
                viewport === 'mobile' ? 'max-w-[390px]' : 'w-full'
              )}
            >
              <VenueTemplateRenderer data={previewData} />
            </div>
          </div>
        </div>
      ) : null}

      {draft.step === 3 ? (
        <div className="mx-auto max-w-3xl rounded-3xl border border-border bg-card p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold">Courts, Rates &amp; Pro Specs</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Set up your opening pricing and optional ground specs for scoreboard templates.
          </p>

          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background p-4">
              <div>
                <p className="text-sm font-bold">Active Courts / Pitches</p>
                <p className="text-xs text-muted-foreground">Add up to 6 courts now; edit any time later.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, courtsCount: Math.max(1, prev.courtsCount - 1) }))
                  }
                  className="grid size-10 place-items-center rounded-xl border border-border"
                  aria-label="Decrease courts"
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-10 text-center text-lg font-bold tabular-nums">
                  {draft.courtsCount}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, courtsCount: Math.min(6, prev.courtsCount + 1) }))
                  }
                  className="grid size-10 place-items-center rounded-xl border border-border"
                  aria-label="Increase courts"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ob-wkday">Weekday Hourly Rate (₹)</Label>
                <Input
                  id="ob-wkday"
                  type="number"
                  value={draft.startingPriceRupees}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, startingPriceRupees: Number(e.target.value) || 800 }))
                  }
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ob-wknd">Weekend Hourly Rate (₹)</Label>
                <Input
                  id="ob-wknd"
                  type="number"
                  value={draft.weekendPriceRupees}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, weekendPriceRupees: Number(e.target.value) || 1000 }))
                  }
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ob-open">Opening Time</Label>
                <Input
                  id="ob-open"
                  type="time"
                  value={draft.openTime}
                  onChange={(e) => setDraft((prev) => ({ ...prev, openTime: e.target.value }))}
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ob-close">Closing Time</Label>
                <Input
                  id="ob-close"
                  type="time"
                  value={draft.closeTime}
                  onChange={(e) => setDraft((prev) => ({ ...prev, closeTime: e.target.value }))}
                  className="mt-1.5 h-11"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="ob-size">Ground Size (optional)</Label>
                <Input
                  id="ob-size"
                  value={draft.groundSize}
                  onChange={(e) => setDraft((prev) => ({ ...prev, groundSize: e.target.value }))}
                  placeholder="90x50 ft"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ob-roof">Roof Height (optional)</Label>
                <Input
                  id="ob-roof"
                  value={draft.roofHeight}
                  onChange={(e) => setDraft((prev) => ({ ...prev, roofHeight: e.target.value }))}
                  placeholder="35 ft"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ob-turf">Turf Grade (optional)</Label>
                <Input
                  id="ob-turf"
                  value={draft.turfSurface}
                  onChange={(e) => setDraft((prev) => ({ ...prev, turfSurface: e.target.value }))}
                  placeholder="FIFA 50mm"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>

            <div>
              <Label>Facilities</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {FACILITY_OPTIONS.map((item) => {
                  const checked = draft.facilities.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleFacility(item)}
                      className={cn(
                        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold',
                        checked
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground'
                      )}
                    >
                      {checked ? <CheckCircle2 className="size-3.5" aria-hidden /> : null}
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraft((prev) => ({ ...prev, step: 2 }))}
              >
                <ArrowLeft className="size-4" aria-hidden /> Back to templates
              </Button>
              <Button
                type="button"
                variant="premium"
                size="lg"
                onClick={() => setDraft((prev) => ({ ...prev, step: 4 }))}
              >
                Claim Subdomain &amp; Publish <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {draft.step === 4 ? (
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold">Claim your subdomain</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              This becomes your live booking link for Google Business Profile, Instagram, and WhatsApp.
            </p>

            <div className="mt-5">
              <Label htmlFor="ob-slug">Your Subdomain</Label>
              <div className="mt-1.5 flex h-12 items-center rounded-xl border border-input bg-background px-3">
                <input
                  id="ob-slug"
                  value={draft.slug || slugifyName(draft.name)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, slug: slugifyName(e.target.value) }))}
                  placeholder="green-lane-arena"
                  className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm font-bold outline-none"
                />
                <span className="shrink-0 text-xs font-bold text-muted-foreground">.bookturfly.in</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs">
                {slugStatus.checking ? (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> Checking availability...
                  </span>
                ) : slugStatus.available === true ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                    <CheckCircle2 className="size-3.5" /> {resolvedSlug}.bookturfly.in is available
                  </span>
                ) : slugStatus.available === false ? (
                  <span className="font-semibold text-destructive">
                    {slugStatus.reason || 'Subdomain unavailable.'}
                  </span>
                ) : null}
              </div>
            </div>

            {userEmail ? (
              <div className="mt-6 space-y-4 border-t border-border pt-6">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Signed in as {userEmail}. Ready to create your venue draft.
                </p>
                {publishError ? (
                  <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive">
                    {publishError}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDraft((prev) => ({ ...prev, step: 3 }))}
                  >
                    <ArrowLeft className="size-4" aria-hidden /> Back
                  </Button>
                  <Button
                    type="button"
                    variant="premium"
                    size="lg"
                    className="flex-1"
                    loading={publishing}
                    disabled={slugStatus.available === false}
                    onClick={() => void handlePublishVenue()}
                  >
                    Create Venue &amp; Launch Checklist <Rocket className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4 border-t border-border pt-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold">Save &amp; claim with an owner account</p>
                  <button
                    type="button"
                    onClick={() => setAuthMode((m) => (m === 'signup' ? 'login' : 'signup'))}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    {authMode === 'signup' ? 'Already have an account? Sign in' : 'Need an account? Sign up'}
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  disabled={authBusy}
                  onClick={() => void handleGoogleAuth()}
                >
                  Continue with Google (Draft saved automatically)
                </Button>

                <form onSubmit={(e) => void handleInlineAuth(e)} className="space-y-3">
                  {authMode === 'signup' ? (
                    <Input
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Your full name"
                      required
                      className="h-11"
                    />
                  ) : null}
                  <Input
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@venue.in"
                    required
                    className="h-11"
                  />
                  <Input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Password (8+ characters)"
                    required
                    minLength={8}
                    className="h-11"
                  />
                  {authMessage ? (
                    <p className="rounded-lg bg-muted p-2.5 text-xs font-medium text-foreground">
                      {authMessage}
                    </p>
                  ) : null}
                  <Button type="submit" variant="premium" className="h-11 w-full" loading={authBusy}>
                    {authMode === 'signup' ? 'Create Account & Continue' : 'Sign In & Continue'}
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
