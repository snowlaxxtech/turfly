import Link from 'next/link';
import { ArrowRight, CheckCircle2, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { claimPrebuiltVenueAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Claim Your Turf Website | BookTurfly',
  robots: { index: false, follow: false },
};

interface ClaimPreview {
  venue_id: string;
  venue_name: string;
  slug: string;
  city: string | null;
  locality: string | null;
  sports: string[] | null;
  expires_at: string;
  is_claimed: boolean;
}

export default async function ClaimTurfPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const supabase = await supabaseServerReadClient();
  const [{ data: auth }, previewRes] = await Promise.all([
    supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    supabase.rpc('preview_claim_token', { p_token: token }),
  ]);

  const preview = (previewRes.data as ClaimPreview | null) || null;
  const user = auth?.user ?? null;

  if (!preview) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
          <XCircle className="mx-auto size-10 text-destructive" aria-hidden />
          <h1 className="mt-3 font-display text-xl font-bold text-foreground">
            Claim link expired or already used
          </h1>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            This single-use ownership link is no longer valid. Ask the BookTurfly team for a fresh claim link or sign in to your Owner Console.
          </p>
          <Link
            href="/owner/login"
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
          >
            Go to Owner Login
          </Link>
        </div>
      </main>
    );
  }

  const location = [preview.locality, preview.city].filter(Boolean).join(', ');
  const nextPath = `/claim/${encodeURIComponent(token)}`;

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
          <ShieldCheck className="size-3.5" aria-hidden /> Pre-Built Turf Ready
        </p>

        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Claim {preview.venue_name}
        </h1>
        {location ? (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <MapPin className="size-3.5 text-primary" aria-hidden />
            {location}
          </p>
        ) : null}

        <div className="mt-5 space-y-2 rounded-2xl border border-border bg-background/70 p-4 text-xs">
          <p className="font-semibold text-foreground">What transfers to your account immediately:</p>
          <ul className="space-y-1.5 text-muted-foreground">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" aria-hidden />
              Your live website (<code className="font-mono text-foreground">{preview.slug}.bookturfly.in</code>)
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" aria-hidden />
              Pre-configured courts, operating hours, and pricing
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" aria-hidden />
              Full Owner Console access (Calendar, Caretaker Roles, UPI Payouts)
            </li>
          </ul>
        </div>

        {sp.error ? (
          <p role="alert" className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            Could not complete claim ({sp.error.replace(/_/g, ' ')}). Try again or contact BookTurfly support.
          </p>
        ) : null}

        <div className="mt-6 space-y-3">
          {user ? (
            <form action={claimPrebuiltVenueAction}>
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                Claim Ownership as {user.email} <ArrowRight className="size-4" aria-hidden />
              </button>
            </form>
          ) : (
            <div className="space-y-2.5">
              <Link
                href={`/login?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                Sign in with Google or Email to Claim <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href={`/signup?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground hover:bg-secondary"
              >
                New to BookTurfly? Create owner account &amp; claim
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
