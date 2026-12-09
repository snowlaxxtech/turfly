'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { ownerSignUpAction, signInWithGoogleAction } from '@/app/owner/auth-actions';
import { TurflyLogo } from '@/components/common/Chrome';
import { OwnerTermsGate } from '@/components/owner/terms/OwnerTermsGate';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';
import { formatVenueSubdomain } from '@/lib/venues/subdomain-slug';
import { validateEmailStrict, validateMeaningfulText } from '@/lib/validation/inputs';
import { cn } from '@/lib/utils';
import { AlertCircle, Building2, Check, Eye, EyeOff, Globe, Mail, ShieldCheck, Users } from 'lucide-react';

export interface OwnerSignupFormProps {
  initialVenue?: string;
  initialSport?: string;
  initialStyle?: string;
  initialPlan?: 'monthly' | 'annual' | '';
}

function toSubdomainPreview(name: string): string {
  return name.trim() ? formatVenueSubdomain(name) : '';
}

export default function OwnerSignupForm({
  initialVenue = '',
  initialSport = '',
  initialStyle = '',
  initialPlan = '',
}: OwnerSignupFormProps) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => ownerSignUpAction(null, fd), null as any);
  const [googleState, googleAction, googlePending] = useActionState(async (_: unknown, fd: FormData) => signInWithGoogleAction(null, fd), null as any);
  const [showPassword, setShowPassword] = React.useState(false);
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [clientError, setClientError] = React.useState('');
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED !== 'false';

  // Persist preview customization locally so the venue onboarding wizard can pre-populate it.
  React.useEffect(() => {
    if (!initialVenue && !initialSport && !initialStyle && !initialPlan) return;
    try {
      window.sessionStorage.setItem(
        'turfly:signup_draft',
        JSON.stringify({
          venue: initialVenue,
          sport: initialSport,
          style: initialStyle,
          plan: initialPlan,
        })
      );
    } catch {
      // Ignore storage failures in private browsing.
    }
  }, [initialVenue, initialSport, initialStyle, initialPlan]);

  const previewHost = initialVenue ? toSubdomainPreview(initialVenue) : '';
  const planBadge =
    initialPlan === 'annual'
      ? `Annual plan · ${formatInr(SITE_CONFIG.annualPrice)}/yr`
      : initialPlan === 'monthly'
        ? `Monthly plan · ${formatInr(SITE_CONFIG.pricePerMonth)}/mo`
        : '';

  function handleOwnerSubmit(event: React.FormEvent<HTMLFormElement>) {
    setClientError('');
    const fd = new FormData(event.currentTarget);
    const nameErr = validateMeaningfulText(String(fd.get('name') || ''), 'Full name', 2, 80);
    if (nameErr) {
      event.preventDefault();
      setClientError(nameErr);
      return;
    }
    const emailCheck = validateEmailStrict(String(fd.get('email') || ''));
    if (!emailCheck.valid) {
      event.preventDefault();
      setClientError(emailCheck.error || 'Enter a valid email address with @.');
    }
  }

  if (state?.pendingConfirmation) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 py-8 text-foreground">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Mail className="size-5" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-foreground">Verify your email</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            We sent a confirmation link to your email. Open it to activate your owner account, then sign in to finish setting up {initialVenue || 'your venue'}.
          </p>
          <p className="mt-3 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-[11px] font-medium text-muted-foreground">
            Owner terms version {OWNER_TERMS_VERSION} was recorded with this signup.
          </p>
          <Button asChild className="mt-5 min-h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
            <Link href="/owner/login">Back to sign in</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start overflow-x-clip bg-background px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] text-foreground sm:justify-center sm:py-10">
      <div className={cn('w-full transition-[max-width] duration-200', termsAccepted ? 'max-w-md' : 'max-w-2xl')}>
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <TurflyLogo />
          <div
            role="tablist"
            aria-label="Account role"
            className="grid w-full max-w-xs grid-cols-2 gap-1.5 rounded-2xl border border-border bg-secondary/75 p-1"
          >
            <Link
              href="/signup"
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
            >
              <Users className="size-3.5" aria-hidden />
              <span>Player</span>
            </Link>
            <span className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-card px-3 text-xs font-bold text-foreground shadow-xs ring-1 ring-border">
              <Building2 className="size-3.5 text-primary" aria-hidden />
              <span>Turf Owner</span>
            </span>
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
              {initialVenue ? `Set up ${initialVenue}` : "Let's get your venue online."}
            </h1>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
              Create your owner account to launch your booking site and manage courts from one calendar.
            </p>
          </div>

          {(previewHost || planBadge) ? (
            <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
              {previewHost ? (
                <span className="inline-flex min-w-0 items-center gap-1.5 break-all">
                  <Globe className="size-3.5 shrink-0" aria-hidden />
                  {previewHost}
                </span>
              ) : null}
              {previewHost && planBadge ? <span aria-hidden>·</span> : null}
              {planBadge ? <span>{planBadge}</span> : null}
            </div>
          ) : null}
        </div>

        {!termsAccepted ? (
          <>
            <OwnerTermsGate onAccept={() => setTermsAccepted(true)} />
            <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
              Already have an owner account?{' '}
              <Link href="/owner/login" className="font-semibold text-primary underline-offset-2 hover:underline">
                Sign in
              </Link>
            </p>
          </>
        ) : (
          <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs leading-5 text-primary">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                Owner terms version {OWNER_TERMS_VERSION} accepted and ready to record on your account.
              </p>
            </div>

            {googleEnabled && (
              <>
                <form action={googleAction as any}>
                  <input type="hidden" name="terms_accepted" value="true" />
                  <input type="hidden" name="terms_version" value={OWNER_TERMS_VERSION} />
                  <button
                    type="submit"
                    disabled={googlePending}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-secondary disabled:opacity-60"
                  >
                    <GoogleMark />
                    {googlePending ? 'Opening Google…' : 'Continue with Google'}
                  </button>
                </form>
                {googleState?.error && (
                  <p className="text-xs font-semibold text-destructive">{googleState.error}</p>
                )}
                <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <span className="h-px flex-1 bg-border" /> or email <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}

            <form action={action as any} onSubmit={handleOwnerSubmit} className="space-y-3.5">
              <input type="hidden" name="terms_accepted" value="true" />
              <input type="hidden" name="terms_version" value={OWNER_TERMS_VERSION} />
              {(clientError || state?.error) && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" /> {clientError || state.error}
                </p>
              )}
              <div>
                <Label htmlFor="name" className="text-xs font-semibold text-foreground">Full name</Label>
                <Input id="name" name="name" required autoComplete="name" placeholder="Ravi Shankar" className="mt-1.5 h-12 rounded-xl border-input bg-background text-base text-foreground sm:text-sm" />
              </div>
              <div>
                <Label htmlFor="email" className="text-xs font-semibold text-foreground">Work email</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@venue.in" className="mt-1.5 h-12 rounded-xl border-input bg-background text-base text-foreground sm:text-sm" />
              </div>
              <div>
                <Label htmlFor="password" className="text-xs font-semibold text-foreground">Password</Label>
                <div className="relative mt-1.5">
                  <Input id="password" name="password" type={showPassword ? 'text' : 'password'} required minLength={8} autoComplete="new-password" placeholder="8+ characters" className="h-12 rounded-xl border-input bg-background pr-12 text-base text-foreground sm:text-sm" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label htmlFor="confirm_password" className="text-xs font-semibold text-foreground">Confirm password</Label>
                <Input id="confirm_password" name="confirm_password" type={showPassword ? 'text' : 'password'} required autoComplete="new-password" placeholder="Repeat password" className="mt-1.5 h-12 rounded-xl border-input bg-background text-base text-foreground sm:text-sm" />
              </div>
              <label className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground">
                <input type="checkbox" name="authority" required className="mt-0.5 size-4 shrink-0 accent-primary" />
                <span>I confirm I am authorised to list this venue business and accept the owner terms.</span>
              </label>
              <Button
                type="submit"
                className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                loading={pending}
              >
                {pending
                  ? 'Creating account…'
                  : initialVenue
                    ? `Create account for ${initialVenue}`
                    : 'Create owner account'}
              </Button>
              <button
                type="button"
                onClick={() => setTermsAccepted(false)}
                className="mx-auto block min-h-11 px-3 text-center text-xs font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Read the owner terms again
              </button>
              <Link href="/owner/login" className="block text-center text-xs font-semibold text-primary hover:underline">
                Already have an owner account? Sign in
              </Link>
            </form>
          </div>
        )}

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Check className="size-3.5 text-primary" aria-hidden /> Mobile verification is required before publishing.
        </p>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41.7 35.1 44 30 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}
