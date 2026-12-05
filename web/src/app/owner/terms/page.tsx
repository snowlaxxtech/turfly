import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { OwnerTermsAcceptance } from '@/components/owner/terms/OwnerTermsAcceptance';
import { isCurrentOwnerTermsVersion, OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';
import { ButtonLink } from '@/components/ui/Button';
import { safeRedirectPath } from '@/lib/url-safety';

export const metadata = { title: 'Owner terms acceptance', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface TermsStatus {
  accepted_at?: string | null;
  version?: string | null;
}

function formatAccepted(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export default async function OwnerTermsPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const nextPath = safeRedirectPath(next, '/owner/dashboard');
  await requireOwner();

  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.rpc('owner_terms_status');
  const status = (data as TermsStatus | null) ?? null;
  const accepted =
    Boolean(status?.accepted_at) && isCurrentOwnerTermsVersion(status?.version);

  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">Owner console</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {accepted ? 'Owner terms accepted' : 'Read and accept the owner terms'}
            </h1>
            <p className="mt-2 max-w-xl text-xs leading-6 text-muted-foreground">
              {accepted
                ? `Your account has accepted owner terms version ${status?.version}. A newer published version will require a fresh acceptance.`
                : `BookTurfly records the exact version you accept. Read every section, then use the accept button that appears at the end. Current version ${OWNER_TERMS_VERSION}.`}
            </p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <CheckCircle2 className="size-5" aria-hidden />
          </span>
        </div>

        <div className="mt-6">
          {accepted ? (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs leading-6 text-muted-foreground">
                Accepted on {formatAccepted(status?.accepted_at)} with version {status?.version}. This
                acceptance is stored on your owner account with an audit record.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink href={nextPath} variant="premium" className="h-11">
                  Continue <ArrowRight aria-hidden />
                </ButtonLink>
                <Link
                  href="/owner/dashboard"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-xs font-bold text-foreground"
                >
                  Owner dashboard
                </Link>
              </div>
            </div>
          ) : (
            <OwnerTermsAcceptance next={nextPath} />
          )}
        </div>

        <p className="mt-5 text-center text-[10px] text-muted-foreground">
          Public legal pages:{' '}
          <Link href="/terms" className="font-semibold text-primary underline underline-offset-2">Terms</Link>,{' '}
          <Link href="/privacy" className="font-semibold text-primary underline underline-offset-2">Privacy</Link>,{' '}
          <Link href="/refund" className="font-semibold text-primary underline underline-offset-2">Refunds</Link>.
        </p>
      </div>
    </main>
  );
}
