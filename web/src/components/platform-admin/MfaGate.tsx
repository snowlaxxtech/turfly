'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { SecurityConsole } from '@/components/platform-admin/SecurityConsole';
import {
  evaluatePlatformAdminMfaGate,
  isSecurityPath,
  safeAdminNextPath,
  type MfaState,
} from '@/lib/auth/mfa';

/**
 * The layout already withholds children for an AAL1 session with a verified
 * factor, so admin data is not rendered while this gate is active. Read the URL
 * after hydration (rather than with `useSearchParams`) so the status card and
 * verification form remain visible without JavaScript; the redirect updates the
 * pathname, which re-syncs the required/next copy.
 */
function InlineSecurityConsole({ state }: { state: MfaState }) {
  const pathname = usePathname();
  const [locationCopy, setLocationCopy] = React.useState({
    required: false,
    nextPath: safeAdminNextPath(null),
  });

  React.useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(window.location.search);
      setLocationCopy({
        required: params.get('required') === '1',
        nextPath: safeAdminNextPath(params.get('next')),
      });
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [pathname]);

  return (
    <SecurityConsole
      state={state}
      required={locationCopy.required}
      nextPath={locationCopy.nextPath}
    />
  );
}

/**
 * Layout-level MFA gate.
 *
 * App Router layouts do not receive the active child pathname, so a server
 * redirect here cannot tell `/platform-admin/security` apart from another admin
 * page and would loop. This client gate evaluates the same pure helper with the
 * real pathname, redirects AAL1 sessions to security, and exempts the security
 * route itself. The layout does not pass admin children when a verified factor
 * needs step-up, so this is not only a visual overlay.
 */
export function MfaGate({
  state,
  children,
}: {
  state: MfaState;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const decision = evaluatePlatformAdminMfaGate(state, pathname);
  const redirectTo = decision.action === 'redirect' ? decision.redirectTo ?? null : null;
  const lastRedirect = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!redirectTo) {
      lastRedirect.current = null;
      return;
    }
    // Include the current query string in `next` without making the server
    // layout depend on search params it cannot see.
    const currentPath = `${window.location.pathname}${window.location.search}`;
    const fresh = evaluatePlatformAdminMfaGate(state, currentPath);
    if (
      fresh.action === 'redirect' &&
      fresh.redirectTo &&
      lastRedirect.current !== fresh.redirectTo
    ) {
      lastRedirect.current = fresh.redirectTo;
      router.replace(fresh.redirectTo);
    }
  }, [redirectTo, state, router]);

  if (state.status === 'enrolled_aal1') {
    return <InlineSecurityConsole state={state} />;
  }

  const showBanner = !isSecurityPath(pathname) && decision.warning !== 'none';

  return (
    <>
      {showBanner && decision.warning === 'setup_required' && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
            <div>
              <p className="font-display text-sm font-bold text-foreground">
                Authenticator app is not set up
              </p>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                Platform admin accounts can approve venues, manage plans and handle money. Add TOTP
                protection now. You are not locked out until enrolment is complete, but this
                warning will stay until a factor is enrolled.
              </p>
            </div>
          </div>
          <Link
            href="/platform-admin/security"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-card px-4 text-xs font-bold text-foreground transition-colors hover:border-amber-500/70"
          >
            Set up authenticator <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}

      {showBanner && decision.warning === 'status_unavailable' && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
            <div>
              <p className="font-display text-sm font-bold text-foreground">
                MFA status could not be checked
              </p>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                Enforcement is paused for this request because Supabase did not return a trustworthy
                assurance level. Open Security to retry and check the project’s MFA configuration.
              </p>
            </div>
          </div>
          <Link
            href="/platform-admin/security"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-card px-4 text-xs font-bold text-foreground transition-colors hover:border-amber-500/70"
          >
            Open security <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}

      {showBanner && decision.warning === 'sign_in_required' && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-destructive/25 bg-destructive/10 p-4 text-xs text-foreground"
        >
          <p className="font-display text-sm font-bold">No active admin session</p>
          <p className="mt-1 text-muted-foreground">
            Sign in again before managing platform settings.
          </p>
        </div>
      )}

      {children}
    </>
  );
}
