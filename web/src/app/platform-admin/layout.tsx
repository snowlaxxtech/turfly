import { requirePlatformAdmin } from '@/lib/auth/guards';
import { getMfaState } from '@/app/platform-admin/security/status';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { MfaGate } from '@/components/platform-admin/MfaGate';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/platform-admin/overview', icon: 'overview', exact: true, section: 'Platform' },
  { label: 'Approvals', href: '/platform-admin/approvals', icon: 'passes', section: 'Platform' },
  { label: 'Venues', href: '/platform-admin/venues', icon: 'venues', section: 'Platform' },
  { label: 'Tool Leads', href: '/platform-admin/tool-leads', icon: 'customers', section: 'Platform' },
  { label: 'Billing', href: '/platform-admin/subscriptions', icon: 'payments', section: 'Platform' },
  { label: 'Security', href: '/platform-admin/security', icon: 'audit', section: 'Platform' },
];

export default async function PlatformAdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requirePlatformAdmin('/platform-admin/overview');
  const mfa = await getMfaState();
  return (
    <DashboardShell
      user={{ full_name: 'Platform Admin', email: admin.email }}
      nav={NAV}
      eyebrow="Platform operations"
      title="Overview"
      titleFromNav
    >
      <MfaGate state={mfa}>
        {mfa.status === 'enrolled_aal1' ? null : children}
      </MfaGate>
    </DashboardShell>
  );
}
