import { requireUser } from '@/lib/auth/guards';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/account', icon: 'overview', exact: true },
  { label: 'My bookings', href: '/account/bookings', icon: 'passes' },
  { label: 'Saved venues', href: '/account/saved', icon: 'venues' },
  { label: 'Reviews', href: '/account/reviews', icon: 'profile' },
  { label: 'Support', href: '/account/support', icon: 'audit' },
  { label: 'Notifications', href: '/account/notifications', icon: 'settings' },
  { label: 'Profile', href: '/account/profile', icon: 'profile' },
  { label: 'Guest lookup', href: '/account/guest-lookup', icon: 'lookup' },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/account');
  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={NAV}
      eyebrow="Player account"
      title="Overview"
    >
      {children}
    </DashboardShell>
  );
}
