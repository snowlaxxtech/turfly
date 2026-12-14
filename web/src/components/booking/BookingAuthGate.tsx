'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertCircle, Lock, Mail, UserPlus } from 'lucide-react';
import { signInWithGooglePlayer } from '@/app/auth/auth-actions';

interface BookingAuthGateProps {
  slug: string;
  venueName?: string;
  draftQuery?: string;
  onBeforeAuth?: () => void;
}

export function BookingAuthGate({ slug, venueName, draftQuery, onBeforeAuth }: BookingAuthGateProps) {
  const querySuffix = draftQuery ? `?${draftQuery}` : '';
  const [returnPath, setReturnPath] = React.useState(`/t/${slug}${querySuffix}#book`);
  const [googleState, googleAction, googlePending] = useActionState(
    async (_prev: unknown, fd: FormData) => (await signInWithGooglePlayer(_prev, fd)) ?? null,
    null as { error?: string } | null
  );
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED !== 'false';

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawPath = window.location.pathname || '/';
    // On custom turf subdomains (`vyan.bookturfly.in/`), `/login` redirects to
    // the main app origin (`bookturfly.in/login`). Always anchor `next` to `/t/<slug>`
    // with the selected slot query parameters so post-login lands straight back on
    // this venue's booking widget with the chosen slot pre-selected.
    const canonicalVenuePath = rawPath.startsWith(`/t/${slug}`)
      ? rawPath
      : rawPath === '/'
        ? `/t/${slug}`
        : `/t/${slug}${rawPath}`;
    setReturnPath(`${canonicalVenuePath}${querySuffix}#book`);
  }, [slug, querySuffix]);

  const encodedNext = encodeURIComponent(returnPath);

  return (
    <div
      id="booking-signin-gate"
      className="space-y-4 rounded-2xl border border-primary/25 bg-primary/[0.04] p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
          <Lock className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground">
            Sign in to confirm your slot{venueName ? ` at ${venueName}` : ''}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            You can browse every venue and check live availability freely. Sign in once with Google or email to lock this slot and receive your digital pass.
          </p>
        </div>
      </div>

      {googleEnabled ? (
        <form
          action={googleAction}
          onSubmit={() => {
            onBeforeAuth?.();
          }}
        >
          <input type="hidden" name="next" value={returnPath} />
          <button
            type="submit"
            disabled={googlePending}
            className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-white px-4 text-sm font-bold text-slate-900 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
          >
            <GoogleLogo />
            {googlePending ? 'Opening Google...' : 'Continue with Google'}
          </button>
        </form>
      ) : null}

      {googleState?.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{googleState.error}</span>
        </div>
      ) : null}

      <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or continue with email <span className="h-px flex-1 bg-border" />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a
          href={`/login?next=${encodedNext}`}
          onClick={() => onBeforeAuth?.()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Mail className="size-3.5" aria-hidden /> Sign in with email
        </a>
        <a
          href={`/signup?next=${encodedNext}`}
          onClick={() => onBeforeAuth?.()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <UserPlus className="size-3.5" aria-hidden /> Create account
        </a>
      </div>

      <p className="text-[11px] leading-4 text-muted-foreground">
        Your selected court, date, and slot stay saved and will be restored automatically right after you sign in.
      </p>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}
