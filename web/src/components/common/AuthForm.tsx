'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { signIn, signUp, ownerSignUp, signInWithGooglePlayer } from '@/app/auth/auth-actions';
import { ownerSignInAction, signInWithGoogleOwnerLoginAction } from '@/app/owner/auth-actions';
import { TurflyLogo } from '@/components/common/Chrome';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User2,
  Users,
} from 'lucide-react';
import { validateEmailStrict, validatePhoneStrict } from '@/lib/validation/inputs';
import { cn } from '@/lib/utils';

type Variant = 'customer-login' | 'customer-signup' | 'owner-login' | 'owner-signup';
type RoleTab = 'player' | 'owner';
type ModeTab = 'login' | 'signup';

const COPY: Record<Variant, { title: string; sub: string; submit: string }> = {
  'customer-login': {
    title: 'Welcome back',
    sub: 'Open the bookings and digital passes you made with venues.',
    submit: 'Log in as Player',
  },
  'customer-signup': {
    title: 'Create player account',
    sub: 'Book turf slots in 3 taps and keep every digital match pass in one place.',
    submit: 'Create Player Account',
  },
  'owner-login': {
    title: 'Owner console sign in',
    sub: 'Manage schedules, walk-ins, dynamic pricing, staff and payouts.',
    submit: 'Sign in to Console',
  },
  'owner-signup': {
    title: 'Launch your turf website',
    sub: 'Go live in 2-3 hours with 0% booking commission and direct UPI payouts.',
    submit: 'Continue to Owner Setup',
  },
};

export default function AuthForm({ variant, next }: { variant: Variant; next?: string }) {
  const [role, setRole] = React.useState<RoleTab>(() =>
    variant.startsWith('owner') ? 'owner' : 'player'
  );
  const [mode, setMode] = React.useState<ModeTab>(() =>
    variant.endsWith('signup') ? 'signup' : 'login'
  );

  const activeVariant: Variant =
    role === 'owner'
      ? mode === 'signup'
        ? 'owner-signup'
        : 'owner-login'
      : mode === 'signup'
        ? 'customer-signup'
        : 'customer-login';

  const isOwner = role === 'owner';
  const isSignup = mode === 'signup';
  const copy = COPY[activeVariant];

  const [playerLoginState, playerLoginAction, playerLoginPending] = useActionState(
    async (_: unknown, fd: FormData) => signIn(null, fd),
    null as any
  );
  const [playerSignupState, playerSignupAction, playerSignupPending] = useActionState(
    async (_: unknown, fd: FormData) => signUp(null, fd),
    null as any
  );
  const [ownerLoginState, ownerLoginAction, ownerLoginPending] = useActionState(
    async (_: unknown, fd: FormData) => ownerSignInAction(null, fd),
    null as any
  );
  const [ownerSignupState, ownerSignupDispatch, ownerSignupPending] = useActionState(
    async (_: unknown, fd: FormData) => ownerSignUp(null, fd),
    null as any
  );

  const activeState =
    activeVariant === 'owner-login'
      ? ownerLoginState
      : activeVariant === 'owner-signup'
        ? ownerSignupState
        : activeVariant === 'customer-signup'
          ? playerSignupState
          : playerLoginState;

  const activeFormAction =
    activeVariant === 'owner-login'
      ? ownerLoginAction
      : activeVariant === 'owner-signup'
        ? ownerSignupDispatch
        : activeVariant === 'customer-signup'
          ? playerSignupAction
          : playerLoginAction;

  const pending =
    activeVariant === 'owner-login'
      ? ownerLoginPending
      : activeVariant === 'owner-signup'
        ? ownerSignupPending
        : activeVariant === 'customer-signup'
          ? playerSignupPending
          : playerLoginPending;

  const googleActionFn = isOwner ? signInWithGoogleOwnerLoginAction : signInWithGooglePlayer;
  const [googleState, googleFormAction, googlePending] = useActionState(
    async (_: unknown, fd: FormData) => googleActionFn(null, fd),
    null as any
  );

  const [showPassword, setShowPassword] = React.useState(false);
  const [clientError, setClientError] = React.useState('');
  const [phoneInput, setPhoneInput] = React.useState('');
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED !== 'false';

  function handleRoleChange(nextRole: RoleTab) {
    setRole(nextRole);
    setClientError('');
  }

  function handleModeChange(nextMode: ModeTab) {
    setMode(nextMode);
    setClientError('');
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    setClientError('');
    const fd = new FormData(event.currentTarget);
    const emailVal = String(fd.get('email') || '');
    const emailCheck = validateEmailStrict(emailVal);
    if (!emailCheck.valid) {
      event.preventDefault();
      setClientError(emailCheck.error || 'Enter a valid email address with @.');
      return;
    }
    if (activeVariant === 'customer-signup') {
      const phoneVal = String(fd.get('phone') || '');
      const phoneCheck = validatePhoneStrict(phoneVal, 'IN');
      if (!phoneCheck.valid) {
        event.preventDefault();
        setClientError(phoneCheck.error || 'Enter an exact 10-digit Indian mobile number.');
        return;
      }
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start overflow-x-clip bg-background px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] text-foreground sm:justify-center sm:py-10">
      <div className="w-full max-w-[27rem]">
        <div className="mb-5 flex items-center justify-between gap-3">
          <TurflyLogo compact />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Home
          </Link>
        </div>

        {/* Role Switcher: Player vs Turf Owner */}
        <div
          role="tablist"
          aria-label="Account role"
          className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-secondary/75 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={role === 'player'}
            onClick={() => handleRoleChange('player')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm',
              role === 'player'
                ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Users className={cn('size-4', role === 'player' && 'text-primary')} aria-hidden />
            <span>Player</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'owner'}
            onClick={() => handleRoleChange('owner')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm',
              role === 'owner'
                ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Building2 className={cn('size-4', role === 'owner' && 'text-primary')} aria-hidden />
            <span>Turf Owner</span>
          </button>
        </div>

        <div className="mb-5 text-center">
          <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            {copy.title}
          </h1>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">{copy.sub}</p>
        </div>

        <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
          {/* Sign in / Create account segmented switch */}
          <div
            role="tablist"
            aria-label="Sign in or create account"
            className="grid grid-cols-2 rounded-xl border border-border bg-secondary/60 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleModeChange('login')}
              className={cn(
                'min-h-10 rounded-lg text-xs font-bold transition-colors',
                mode === 'login' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => handleModeChange('signup')}
              className={cn(
                'min-h-10 rounded-lg text-xs font-bold transition-colors',
                mode === 'signup' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Create account
            </button>
          </div>

          {activeVariant === 'owner-signup' ? (
            <div className="space-y-4 pt-1">
              <div className="rounded-2xl border border-primary/25 bg-primary/[0.06] p-4 space-y-2.5">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary">
                  <ShieldCheck className="size-3.5" aria-hidden /> Live in 2-3 hours · 0% Commission
                </p>
                <ul className="space-y-2 text-xs text-foreground/90">
                  {[
                    'Branded booking website + 360° turf tour',
                    '5-minute UPI holds & 35% advance / Pay at Venue',
                    'Walk-in calendar, price grid & cash handover desk',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/owner/signup"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.99]"
              >
                Register Your Turf <ArrowRight className="size-4" aria-hidden />
              </Link>
              <p className="text-center text-[11px] leading-5 text-muted-foreground">
                You will review and accept the short 2-step BookTurfly Owner Terms on the next screen.
              </p>
            </div>
          ) : (
            <>
              {googleEnabled && (
                <div className="space-y-3">
                  <form action={googleFormAction}>
                    {next != null ? <input type="hidden" name="next" value={next} /> : null}
                    <button
                      type="submit"
                      disabled={googlePending}
                      className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-secondary active:scale-[0.99] disabled:opacity-60"
                    >
                      <GoogleMark />
                      {googlePending
                        ? 'Opening Google...'
                        : `Continue with Google (${isOwner ? 'Owner' : 'Player'})`}
                    </button>
                  </form>
                  {googleState?.error ? (
                    <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{googleState.error}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
                  </div>
                </div>
              )}

              <form action={activeFormAction} onSubmit={handleFormSubmit} className="space-y-4">
                {clientError || activeState?.error ? (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{clientError || activeState?.error}</span>
                  </div>
                ) : null}
                {activeState?.pendingConfirmation ? (
                  <div aria-live="polite" className="rounded-xl border border-primary/25 bg-primary/10 p-3 text-xs font-semibold text-primary">
                    Confirmation email sent. Open the link to activate your account.
                  </div>
                ) : null}

                {isSignup ? (
                  <Field label="Full name" name="name" type="text" icon={User2} placeholder="Arun Kumar" required autoComplete="name" />
                ) : null}

                <Field
                  label={isOwner ? 'Work email' : 'Email'}
                  name="email"
                  type="email"
                  icon={Mail}
                  placeholder="you@example.com"
                  required
                  autoComplete="username"
                  inputMode="email"
                />

                {activeVariant === 'customer-signup' ? (
                  <Field
                    label="Mobile (+91 exact 10 digits)"
                    name="phone"
                    type="tel"
                    icon={Phone}
                    value={phoneInput}
                    onChange={(event) => {
                      const onlyDigits = event.target.value.replace(/\D/g, '').slice(0, 10);
                      setPhoneInput(onlyDigits);
                      if (clientError) setClientError('');
                    }}
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    placeholder="9876543210"
                    required
                    autoComplete="tel-national"
                    inputMode="numeric"
                    hint="Exact 10 digits only. Used for booking updates."
                  />
                ) : null}

                <PasswordField
                  label="Password"
                  name="password"
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  minLength={isSignup ? 8 : undefined}
                  show={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                />

                {isSignup ? (
                  <label className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground">
                    <input type="checkbox" name="terms" required className="mt-0.5 size-4 shrink-0 accent-primary" />
                    <span>
                      I accept the{' '}
                      <Link href="/terms" target="_blank" className="font-semibold text-primary underline underline-offset-2">
                        terms
                      </Link>{' '}
                      and{' '}
                      <Link href="/privacy" target="_blank" className="font-semibold text-primary underline underline-offset-2">
                        privacy notice
                      </Link>
                      .
                    </span>
                  </label>
                ) : null}

                {!isSignup ? (
                  <div className="flex justify-end">
                    <Link
                      href={isOwner ? '/owner/forgot-password' : '/auth/forgot-password'}
                      className="inline-flex min-h-10 items-center text-xs font-semibold text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                ) : null}

                {next != null ? <input type="hidden" name="next" value={next} /> : null}

                <button
                  type="submit"
                  disabled={pending}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50"
                >
                  {pending ? (
                    <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
                  ) : (
                    copy.submit
                  )}
                </button>

                {process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP === 'true' && !isOwner ? (
                  <p className="text-center text-xs text-muted-foreground">
                    <Link href="/auth/otp" className="inline-flex min-h-10 items-center font-semibold text-primary underline-offset-2 hover:underline">
                      Use mobile OTP instead
                    </Link>
                  </p>
                ) : null}
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  type,
  placeholder,
  icon: Icon,
  required,
  autoComplete,
  inputMode,
  hint,
  value,
  onChange,
  maxLength,
  pattern,
}: {
  label: string;
  name: string;
  type: string;
  placeholder?: string;
  icon: React.ComponentType<{ className?: string }>;
  required?: boolean;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'numeric';
  hint?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  maxLength?: number;
  pattern?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-foreground">{label}</span>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          id={name}
          name={name}
          type={type}
          required={required}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          maxLength={maxLength}
          pattern={pattern}
          aria-describedby={hint ? `${name}-hint` : undefined}
          className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 text-base text-foreground placeholder:text-muted-foreground/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
        />
      </div>
      {hint ? <span id={`${name}-hint`} className="mt-1 block text-[11px] leading-4 text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function PasswordField({
  label,
  name,
  placeholder,
  autoComplete,
  minLength,
  show,
  onToggle,
}: {
  label: string;
  name: string;
  placeholder?: string;
  autoComplete: string;
  minLength?: number;
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-foreground">{label}</span>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          id={name}
          name={name}
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-12 text-base text-foreground placeholder:text-muted-foreground/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </label>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41.7 35.1 44 30 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}
