import Link from 'next/link';
import { getGuardContext } from '@/lib/auth/guards';
import AcceptStaffForm from '@/components/owner/AcceptStaffForm';
import { PublicFooter } from '@/components/common/Chrome';

export const metadata = { title: 'Accept staff invitation' };
export const dynamic = 'force-dynamic';

export default async function StaffAcceptPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex-1 grid place-items-center px-4 py-16">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h1 className="font-display text-xl font-bold text-foreground">Staff invitation</h1>
          <p className="mt-1 mb-4 text-xs text-muted-foreground">
            Accept access with the email address the invitation was sent to.
          </p>
          {!token ? (
            <p className="text-xs font-semibold text-destructive">This link is missing its invitation token.</p>
          ) : !ctx.user ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Sign in or create an account using the invited email, then reopen this link.</p>
              <Link href={`/login?next=${encodeURIComponent(`/staff/accept?token=${token}`)}`} className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground">Sign in</Link>
            </div>
          ) : (
            <AcceptStaffForm token={token} />
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
