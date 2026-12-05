import { requirePlatformAdmin } from '@/lib/auth/guards';
import { getMfaState } from '@/app/platform-admin/security/status';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { MfaGate } from '@/components/platform-admin/MfaGate';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/platform-admin/overview', icon: 'overview', exact: true, section: 'Operations' },
  { label: 'Approval queue', href: '/platform-admin/approvals', icon: 'passes', section: 'Operations' },
  { label: 'Operations health', href: '/platform-admin/operations', icon: 'overview', section: 'Operations' },
  { label: 'Support', href: '/platform-admin/support', icon: 'lookup', section: 'Operations' },
  { label: 'Venues', href: '/platform-admin/venues', icon: 'venues', section: 'Supply' },
  { label: 'Owners', href: '/platform-admin/owners', icon: 'staff', section: 'Supply' },
  { label: 'Custom domains', href: '/platform-admin/domains', icon: 'venues', section: 'Supply' },
  { label: 'Players', href: '/platform-admin/players', icon: 'profile', section: 'Demand' },
  { label: 'Subscription plans', href: '/platform-admin/plans', icon: 'pricing', section: 'Revenue' },
  { label: 'Subscriptions', href: '/platform-admin/subscriptions', icon: 'payments', section: 'Revenue' },
  { label: 'Payments', href: '/platform-admin/payments', icon: 'bookings', section: 'Revenue' },
  { label: 'Refunds', href: '/platform-admin/refunds', icon: 'audit', section: 'Revenue' },
  { label: 'Reviews', href: '/platform-admin/reviews', icon: 'profile', section: 'Trust' },
  { label: 'Audit logs', href: '/platform-admin/audit-logs', icon: 'settings', section: 'Trust' },
  { label: 'Security', href: '/platform-admin/security', icon: 'audit', section: 'Trust' },
  { label: 'Platform settings', href: '/platform-admin/settings', icon: 'settings', section: 'Trust' },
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
