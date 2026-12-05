import Link from 'next/link';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell } from '@/components/shell/DashboardShell';
import VerifyMobileForm from '@/components/owner/VerifyMobileForm';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Verify mobile' };
export const dynamic = 'force-dynamic';

const NAV = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview' as const, exact: true },
  { label: 'Onboarding', href: '/owner/onboarding', icon: 'add' as const },
];

export default async function OwnerVerifyMobilePage() {
  const ctx = await requireOwner();
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.rpc('owner_phone_status');
  const status = (Array.isArray(data) ? data[0] : data) as { verified?: boolean; phone?: string | null } | null;

  return (
    <DashboardShell user={{ full_name: ctx.user.full_name, email: ctx.user.email }} nav={NAV} eyebrow="Owner verification" title="Mobile">
      <div className="max-w-xl space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Verify your mobile</h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            A verified phone is mandatory before submitting a venue for review or publishing sensitive website changes. Verification uses Supabase Auth, not a client-side flag.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={status?.verified ? 'default' : 'warn'}>{status?.verified ? 'verified' : 'verification required'}</Badge>
          {status?.phone && <span className="text-xs text-muted-foreground">{status.phone}</span>}
        </div>
        <VerifyMobileForm currentPhone={status?.phone || null} verified={Boolean(status?.verified)} />
        <p className="text-[11px] text-muted-foreground">
          Need to change numbers? Verify the new number here; Supabase replaces the confirmed phone on success. If SMS is not configured you will see a configuration error and no code is sent.
        </p>
        <Link href="/owner/onboarding" className="inline-flex text-xs font-bold text-primary hover:underline">Continue onboarding →</Link>
      </div>
    </DashboardShell>
  );
}
