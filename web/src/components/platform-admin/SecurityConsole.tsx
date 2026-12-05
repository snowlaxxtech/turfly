'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  enrollTotpAction,
  unenrollTotpAction,
  verifyTotpAction,
} from '@/app/platform-admin/security/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  EnrollActionResult,
  MfaActionFailure,
  MfaFactorSummary,
  MfaState,
  UnenrollActionResult,
  VerifyActionResult,
} from '@/lib/auth/mfa';

function factorLabel(factor: MfaFactorSummary): string {
  return factor.friendlyName || `Authenticator ${factor.id.slice(0, 8)}`;
}

function formatFactorDate(createdAt: string | null): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function levelLabel(level: string | null): string {
  if (!level) return 'No active session';
  if (level === 'aal1') return 'AAL1, sign-in only';
  if (level === 'aal2') return 'AAL2, authenticator verified';
  return level.toUpperCase();
}

function NextPathLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {children}
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function ActionError({ failure }: { failure: MfaActionFailure }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-foreground"
    >
      <p className="font-bold">{failure.error}</p>
      {failure.hint && <p className="mt-1 text-muted-foreground">{failure.hint}</p>}
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">Code: {failure.code}</p>
    </div>
  );
}

function ActionSuccess({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/10 p-3 text-xs text-foreground"
    >
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function RequiredBanner({ state, nextPath }: { state: MfaState; nextPath: string }) {
  if (state.status === 'verified_aal2') {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="font-display text-sm font-bold text-foreground">
              This session is verified
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              You can continue to the admin page that requested verification.
            </p>
          </div>
        </div>
        <NextPathLink href={nextPath}>Continue</NextPathLink>
      </div>
    );
  }

  if (state.status === 'unavailable' || state.status === 'anonymous') {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-foreground">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <div>
          <p className="font-display text-sm font-bold">Verification could not be enforced</p>
          <p className="mt-1 text-muted-foreground">
            The security status is unavailable, so this page cannot make an honest AAL2 claim.
            Retry below or check Supabase MFA configuration. Platform admin server actions still
            re-check your role.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-foreground">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
      <div>
        <p className="font-display text-sm font-bold">Authenticator verification required</p>
        <p className="mt-1 text-muted-foreground">
          {state.status === 'enrolled_aal1' && state.verifiedTotpFactors.length > 0
            ? 'An authenticator is enrolled, but this browser has not verified it. Enter a code below to upgrade the session to AAL2.'
            : state.status === 'enrolled_aal1'
              ? 'Another MFA factor is active, but no authenticator app is enrolled in this console. Add TOTP below to protect this admin account here.'
              : 'Set up an authenticator app to finish protecting the platform admin console. Admins are not locked out until enrolment is complete.'}
        </p>
      </div>
    </div>
  );
}

function StatusCard({
  state,
  retrying,
  onRetry,
}: {
  state: MfaState;
  retrying: boolean;
  onRetry: () => void;
}) {
  const meta =
    state.status === 'verified_aal2'
      ? { label: 'Verified', variant: 'default' as const, description: 'A verified factor protects this account and this session is AAL2.' }
      : state.status === 'enrolled_aal1'
        ? { label: 'Verification required', variant: 'warn' as const, description: 'A verified factor exists, but this browser session is still AAL1.' }
        : state.status === 'not_enrolled'
          ? { label: 'Not set up', variant: 'warn' as const, description: 'No authenticator factor is enrolled yet. The console stays available until enrolment completes.' }
          : state.status === 'anonymous'
            ? { label: 'Sign-in required', variant: 'danger' as const, description: 'No authenticated session was found for this request.' }
            : { label: 'Status unavailable', variant: 'danger' as const, description: 'Supabase did not return a trustworthy assurance level.' };

  const verificationDate = formatFactorDate(state.verifiedTotpFactors[0]?.createdAt ?? null);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-border bg-gradient-to-br from-primary/5 via-card to-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div>
              <CardTitle className="text-lg">Authenticator app (TOTP)</CardTitle>
              <CardDescription className="mt-1 max-w-2xl">
                Time-based one-time passwords protect the platform admin console. Status comes
                directly from Supabase Auth  -  nothing is inferred from this browser.
              </CardDescription>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant={meta.variant}>{meta.label}</Badge>
                {verificationDate && (
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Enrolled since {verificationDate}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={onRetry}
            loading={retrying}
            aria-label="Refresh authenticator status"
          >
            {!retrying && <RefreshCw className="size-4" aria-hidden />}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <p className="text-xs leading-relaxed text-muted-foreground">{meta.description}</p>

        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background/60 p-3">
            <dt className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Current assurance
            </dt>
            <dd className="mt-1 text-sm font-bold text-foreground">{levelLabel(state.currentLevel)}</dd>
          </div>
          <div className="rounded-xl border border-border bg-background/60 p-3">
            <dt className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Next possible level
            </dt>
            <dd className="mt-1 text-sm font-bold text-foreground">{levelLabel(state.nextLevel)}</dd>
          </div>
          <div className="rounded-xl border border-border bg-background/60 p-3">
            <dt className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Authenticator factors
            </dt>
            <dd className="mt-1 text-sm font-bold text-foreground">
              {state.verifiedTotpFactors.length} verified
              {state.unverifiedTotpCount > 0 ? ` · ${state.unverifiedTotpCount} unfinished` : ''}
            </dd>
          </div>
        </dl>

        {state.otherVerifiedFactorCount > 0 && (
          <p className="rounded-xl border border-border bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Your account also has {state.otherVerifiedFactorCount} verified non-TOTP factor
            {state.otherVerifiedFactorCount === 1 ? '' : 's'}. This console manages authenticator
            apps only; other factor types stay managed in Supabase or by another platform admin.
          </p>
        )}

        {state.error && (
          <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 p-3">
            <p className="text-xs font-bold text-foreground">{state.error.message}</p>
            {state.error.hint && <p className="mt-1 text-[11px] text-muted-foreground">{state.error.hint}</p>}
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">Code: {state.error.code}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EnrollmentInstructions() {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-muted-foreground">
      <li>Install an authenticator app such as Google Authenticator, Microsoft Authenticator, 1Password or Authy.</li>
      <li>Scan the QR code below, or enter the setup key manually if your camera is unavailable.</li>
      <li>Enter the current 6-digit code from the app to finish enrolment.</li>
    </ol>
  );
}

function EnrolmentSetup({
  result,
  verifyState,
  verifyAction,
  verifying,
  nextPath,
}: {
  result: Extract<EnrollActionResult, { ok: true }>;
  verifyState: VerifyActionResult | null;
  verifyAction: (formData: FormData) => void;
  verifying: boolean;
  nextPath: string;
}) {
  if (verifyState?.ok) {
    return (
      <ActionSuccess>
        <p className="font-bold">Authenticator verified. This browser session is now AAL2.</p>
        <p className="mt-1 text-muted-foreground">
          The setup key and QR code are no longer displayed.
        </p>
        <NextPathLink href={nextPath}>Continue to admin</NextPathLink>
      </ActionSuccess>
    );
  }

  return (
    <div className="space-y-4" aria-live="polite">
      <ActionSuccess>
        <span className="font-bold">Authenticator setup started.</span> The QR code and setup key
        are shown only in this response. If you leave before verifying, start setup again.
      </ActionSuccess>

      <div className="grid gap-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
        <div className="mx-auto w-full max-w-[260px]">
          {result.qrDataUrl ? (
            <div className="rounded-2xl border border-border bg-white p-3 shadow-sm">
              <Image
                src={result.qrDataUrl}
                alt="QR code for adding the BookTurfly platform admin account to an authenticator app"
                width={220}
                height={220}
                unoptimized
                className="mx-auto h-auto w-full max-w-[220px]"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-foreground">
              Supabase did not return a QR image. Use the setup key instead, or start setup again.
            </div>
          )}
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <QrCode className="size-3.5" aria-hidden /> Scan with your authenticator app
          </p>
        </div>

        <div className="min-w-0 space-y-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Can’t scan?
            </p>
            <details className="mt-1 rounded-xl border border-border bg-background/60 p-3">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-foreground">
                <KeyRound className="size-4 text-primary" aria-hidden /> Show setup key
              </summary>
              <div className="mt-2 space-y-2">
                <code
                  className="block break-all rounded-lg bg-muted p-3 font-mono text-[11px] leading-relaxed text-foreground"
                  aria-label="Authenticator setup key"
                >
                  {result.secret}
                </code>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Treat this key like a password. BookTurfly support will never ask for it. It is
                  displayed only after you start setup.
                </p>
              </div>
            </details>
          </div>

          <VerifyForm
            action={verifyAction}
            pending={verifying}
            state={verifyState}
            factors={[]}
            lockedFactorId={result.factorId}
            nextPath={nextPath}
            showRemoveHint={false}
          />
        </div>
      </div>

      <details className="rounded-xl border border-border bg-background/60 p-3">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-foreground">
          <Smartphone className="size-4 text-primary" aria-hidden /> How do I use this app?
        </summary>
        <div className="mt-2">
          <EnrollmentInstructions />
        </div>
      </details>
    </div>
  );
}

function VerifyForm({
  action,
  pending,
  state,
  factors,
  lockedFactorId,
  nextPath,
  showRemoveHint,
}: {
  action: (formData: FormData) => void;
  pending: boolean;
  state: VerifyActionResult | null;
  factors: MfaFactorSummary[];
  lockedFactorId?: string;
  nextPath: string;
  showRemoveHint: boolean;
}) {
  const selectable = !lockedFactorId && factors.length > 1;
  const defaultFactorId = lockedFactorId || factors[0]?.id || '';
  const [factorId, setFactorId] = React.useState(defaultFactorId);

  React.useEffect(() => {
    if (!selectable) setFactorId(defaultFactorId);
  }, [defaultFactorId, selectable]);

  if (!defaultFactorId) return null;

  if (state?.ok) {
    return (
      <ActionSuccess>
        <p className="font-bold">Authenticator verified. This browser session is now AAL2.</p>
        <NextPathLink href={nextPath}>Continue to admin</NextPathLink>
      </ActionSuccess>
    );
  }

  return (
    <form action={action} className="space-y-3">
      {selectable ? (
        <div className="space-y-1.5">
          <Label htmlFor="mfa-factor">Authenticator</Label>
          <Select
            name="factor_id"
            value={factorId}
            onValueChange={setFactorId}
          >
            <SelectTrigger id="mfa-factor" className="h-11">
              <SelectValue placeholder="Choose an authenticator" />
            </SelectTrigger>
            <SelectContent>
              {factors.map((factor) => (
                <SelectItem key={factor.id} value={factor.id}>
                  {factorLabel(factor)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <input type="hidden" name="factor_id" value={defaultFactorId} />
      )}

      <div className="space-y-1.5">
        <Label htmlFor="mfa-code">6-digit code from your authenticator app</Label>
        <Input
          id="mfa-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          spellCheck={false}
          className="h-11 max-w-[13rem] font-mono text-lg tracking-[0.35em]"
          aria-describedby="mfa-code-help mfa-code-error"
          onInput={(event) => {
            const input = event.currentTarget;
            input.value = input.value.replace(/\D/g, '').slice(0, 6);
          }}
        />
        <p id="mfa-code-help" className="text-[11px] leading-relaxed text-muted-foreground">
          Codes rotate every 30 seconds. If the newest code fails, check that your device date and
          time are automatic.
        </p>
      </div>

      {state && !state.ok && (
        <div id="mfa-code-error">
          <ActionError failure={state} />
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto">
          Verify and activate
        </Button>
        {pending && (
          <span className="text-[11px] text-muted-foreground" role="status">
            Checking the code with Supabase…
          </span>
        )}
      </div>

      {showRemoveHint && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          The remove option appears after this session is verified. Supabase requires an AAL2
          session to unenroll a verified factor.
        </p>
      )}
    </form>
  );
}

function EnrolmentPanel({
  state,
  nextPath,
  onChanged,
}: {
  state: MfaState;
  nextPath: string;
  onChanged: () => void;
}) {
  const [enrollState, enrollAction, enrolling] = React.useActionState<
    EnrollActionResult | null,
    FormData
  >(enrollTotpAction, null);
  const [verifyState, verifyAction, verifying] = React.useActionState<
    VerifyActionResult | null,
    FormData
  >(verifyTotpAction, null);

  React.useEffect(() => {
    if (verifyState?.ok) onChanged();
  }, [verifyState, onChanged]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enrol an authenticator app</CardTitle>
        <CardDescription>
          Add a TOTP authenticator to this platform-admin account. You can create unlimited venue
          drafts without MFA, but this console is where approvers and finance actions live.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {enrollState?.ok ? (
          <EnrolmentSetup
            result={enrollState}
            verifyState={verifyState}
            verifyAction={verifyAction}
            verifying={verifying}
            nextPath={nextPath}
          />
        ) : (
          <>
            {state.otherVerifiedFactorCount > 0 && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
                Another MFA factor is already active. This console manages authenticator apps only;
                adding TOTP here creates a separate, independently verifiable factor.
              </div>
            )}

            {state.unverifiedTotpCount > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-foreground">
                An unfinished setup exists from an earlier attempt. Starting again removes that
                stale factor so you do not accumulate unusable entries.
              </div>
            )}

            {enrollState && !enrollState.ok && <ActionError failure={enrollState} />}

            <form action={enrollAction} className="space-y-3">
              <Button type="submit" size="lg" loading={enrolling} className="w-full sm:w-auto">
                Set up authenticator app
              </Button>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Supabase generates the QR code and setup key. This page never stores them; the key
                is shown only once in this response.
              </p>
            </form>

            <EnrollmentInstructions />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function VerifyPanel({
  state,
  nextPath,
  onChanged,
}: {
  state: MfaState;
  nextPath: string;
  onChanged: () => void;
}) {
  const [verifyState, verifyAction, verifying] = React.useActionState<
    VerifyActionResult | null,
    FormData
  >(verifyTotpAction, null);

  React.useEffect(() => {
    if (verifyState?.ok) onChanged();
  }, [verifyState, onChanged]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verify this session</CardTitle>
        <CardDescription>
          An authenticator is already enrolled. Enter the current code to upgrade this browser
          session from AAL1 to AAL2 before opening admin data.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
            Enrolled authenticator{state.verifiedTotpFactors.length === 1 ? '' : 's'}
          </p>
          <ul className="mt-2 space-y-1">
            {state.verifiedTotpFactors.map((factor) => (
              <li key={factor.id} className="flex flex-wrap items-center gap-2 text-xs text-foreground">
                <ShieldCheck className="size-3.5 text-primary" aria-hidden />
                <span className="font-semibold">{factorLabel(factor)}</span>
                {formatFactorDate(factor.createdAt) && (
                  <span className="text-[11px] text-muted-foreground">
                    Since {formatFactorDate(factor.createdAt)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <VerifyForm
          action={verifyAction}
          pending={verifying}
          state={verifyState}
          factors={state.verifiedTotpFactors}
          nextPath={nextPath}
          showRemoveHint
        />
      </CardContent>
    </Card>
  );
}

function UnenrollPanel({
  state,
  onChanged,
}: {
  state: MfaState;
  onChanged: () => void;
}) {
  const [unenrollState, unenrollAction, unenrolling] = React.useActionState<
    UnenrollActionResult | null,
    FormData
  >(unenrollTotpAction, null);
  const [factorId, setFactorId] = React.useState(state.verifiedTotpFactors[0]?.id || '');
  const factors = state.verifiedTotpFactors;

  React.useEffect(() => {
    if (unenrollState?.ok) onChanged();
  }, [unenrollState, onChanged]);

  React.useEffect(() => {
    if (!factors.some((factor) => factor.id === factorId)) {
      setFactorId(factors[0]?.id || '');
    }
  }, [factors, factorId]);

  if (factors.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Remove authenticator</CardTitle>
        <CardDescription>
          Removing MFA is a security downgrade. Supabase requires this session to be AAL2, so
          verify above before removing a verified factor.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {unenrollState?.ok ? (
          <ActionSuccess>
            <span className="font-bold">Authenticator removed.</span> Set up a new authenticator
            before relying on MFA for future admin sign-ins.
          </ActionSuccess>
        ) : (
          <details className="rounded-xl border border-destructive/25 bg-destructive/5 p-3">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-destructive">
              <ShieldAlert className="size-4" aria-hidden /> Confirm removal
            </summary>

            <form action={unenrollAction} className="mt-3 space-y-3">
              {factors.length > 1 ? (
                <div className="space-y-1.5">
                  <Label htmlFor="unenroll-factor">Authenticator to remove</Label>
                  <Select name="factor_id" value={factorId} onValueChange={setFactorId}>
                    <SelectTrigger id="unenroll-factor" className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {factors.map((factor) => (
                        <SelectItem key={factor.id} value={factor.id}>
                          {factorLabel(factor)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <input type="hidden" name="factor_id" value={factors[0].id} />
              )}

              <div className="space-y-1.5">
                <Label htmlFor="mfa-confirm">Type UNENROLL to confirm</Label>
                <Input
                  id="mfa-confirm"
                  name="confirm"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  minLength={8}
                  maxLength={8}
                  required
                  pattern="UNENROLL"
                  className="h-11 max-w-[13rem] font-mono uppercase tracking-[0.12em]"
                  aria-describedby="mfa-confirm-help"
                  onInput={(event) => {
                    event.currentTarget.value = event.currentTarget.value.toUpperCase();
                  }}
                />
                <p id="mfa-confirm-help" className="text-[11px] leading-relaxed text-muted-foreground">
                  Losing this device without another factor can lock you out. Recovery is not
                  available in this console.
                </p>
              </div>

              {unenrollState && !unenrollState.ok && <ActionError failure={unenrollState} />}

              <Button
                type="submit"
                variant="destructive"
                size="lg"
                loading={unenrolling}
                className="w-full sm:w-auto"
              >
                Remove authenticator
              </Button>
            </form>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function HowItWorks() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>What TOTP covers and does not cover</CardTitle>
        <CardDescription>
          Review the limits before relying on this factor.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          TOTP is time-based: your authenticator app derives a 6-digit code from a shared secret
          and the current 30-second window. Codes work offline, but your device clock must be
          accurate.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Any TOTP-compatible app works; no SMS or email fallback is used here.</li>
          <li>
            BookTurfly does not currently issue recovery codes in this console. If you lose the
            authenticator device, recovery needs another platform admin or an out-of-band Supabase
            admin action. Keep a second admin enrolled and store any recovery codes outside this
            app if Supabase issues them.
          </li>
          <li>
            MFA verifies this browser session. It does not replace role checks, RLS, or server-side
            authorisation  -  the server re-checks platform-admin membership on every action.
          </li>
          <li>
            Verification signs out your other AAL1 sessions as Supabase rotates the session to
            AAL2. Sign in again on other devices and verify there.
          </li>
        </ul>
        <p className="rounded-xl border border-border bg-background/60 p-3 text-[11px]">
          Never share a TOTP code or setup key. BookTurfly support will never ask for either. If an
          unexpected enrolment appears, remove it after verifying and tell another platform admin.
        </p>
      </CardContent>
    </Card>
  );
}

export function SecurityConsole({
  state,
  required,
  nextPath,
}: {
  state: MfaState;
  required: boolean;
  nextPath: string;
}) {
  const router = useRouter();
  const [retrying, startRetrying] = React.useTransition();

  // A successful verify rotates the Supabase session cookie and changes the AAL.
  // Refresh the server tree so the layout gate receives verified_aal2.
  const refresh = React.useCallback(() => {
    router.refresh();
  }, [router]);

  const retry = React.useCallback(() => {
    startRetrying(() => router.refresh());
  }, [startRetrying, router]);

  const hasManagedFactor = state.verifiedTotpFactors.length > 0;
  const isUnavailable = state.status === 'unavailable';
  const isAnonymous = state.status === 'anonymous';

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Authenticator app security
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          Enrol, verify, or remove a TOTP authenticator for this account. Status is read from
          Supabase Auth; no success state is simulated in the browser.
        </p>
      </header>

      {required && <RequiredBanner state={state} nextPath={nextPath} />}

      <StatusCard state={state} retrying={retrying} onRetry={retry} />

      {isAnonymous ? (
        <Card>
          <CardHeader>
            <CardTitle>Sign in again</CardTitle>
            <CardDescription>
              MFA settings are tied to your Supabase session. Re-authenticate to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/owner/login?next=%2Fplatform-admin%2Fsecurity"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              Go to sign-in
            </Link>
          </CardContent>
        </Card>
      ) : isUnavailable ? (
        <Card>
          <CardHeader>
            <CardTitle>Authenticator status unavailable</CardTitle>
            <CardDescription>
              No enforcement decision was made. This is a configuration or connectivity problem,
              not a successful MFA check.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-foreground">
              <p className="font-bold">{state.error?.message || 'Supabase did not return MFA state.'}</p>
              {state.error?.hint && (
                <p className="mt-1 text-muted-foreground">{state.error.hint}</p>
              )}
              {state.error?.code && (
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  Code: {state.error.code}
                </p>
              )}
            </div>
            <Button type="button" variant="outline" size="lg" onClick={retry} loading={retrying}>
              Retry status
            </Button>
          </CardContent>
        </Card>
      ) : !hasManagedFactor ? (
        <EnrolmentPanel state={state} nextPath={nextPath} onChanged={refresh} />
      ) : state.status === 'verified_aal2' ? (
        <UnenrollPanel state={state} onChanged={refresh} />
      ) : (
        <VerifyPanel state={state} nextPath={nextPath} onChanged={refresh} />
      )}

      <HowItWorks />
    </div>
  );
}
