'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, CalendarRange, BookOpen, Settings2, Tags, Images, Wallet, Users, Plus,
  Menu, ChevronDown, Check, LogOut, ShieldCheck, User2, CalendarCheck2, KeyRound, Building2,
  ExternalLink, ReceiptText, Banknote, BarChart3, IndianRupee, Contact, Globe, TicketPercent,
  Sparkles, Star, type LucideIcon,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/owner/NotificationBell';
import { OwnerPreferences } from '@/components/owner/OwnerPreferences';
import { translateOwnerLabel } from '@/components/owner/owner-labels';
import { TurflyLogo } from '@/components/common/Chrome';
import { MomentumStrip } from '@/components/ui/MomentumStrip';
import { signOut } from '@/app/auth/auth-actions';
import { LOCALE_COOKIE, isLocale, type Locale } from '@/i18n/config';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/utils';

export type ShellIcon =
  | 'overview' | 'calendar' | 'bookings' | 'settings' | 'pricing' | 'photos' | 'payments'
  | 'venues' | 'add' | 'staff' | 'audit' | 'profile' | 'passes' | 'lookup'
  | 'expenses' | 'cash' | 'reports' | 'finance' | 'customers' | 'website' | 'coupons'
  | 'promotions' | 'reviews';

const ICONS: Record<ShellIcon, LucideIcon> = {
  overview: LayoutDashboard,
  calendar: CalendarRange,
  bookings: BookOpen,
  settings: Settings2,
  pricing: Tags,
  photos: Images,
  payments: Wallet,
  venues: Building2,
  add: Plus,
  staff: Users,
  audit: ShieldCheck,
  profile: User2,
  passes: CalendarCheck2,
  lookup: KeyRound,
  expenses: ReceiptText,
  cash: Banknote,
  reports: BarChart3,
  finance: IndianRupee,
  customers: Contact,
  website: Globe,
  coupons: TicketPercent,
  promotions: Sparkles,
  reviews: Star,
};

export interface ShellNavItem {
  label: string;
  href: string;
  icon: ShellIcon;
  exact?: boolean;
  section?: string;
}

export interface ShellVenue {
  id: string;
  name: string;
  slug: string;
  status: string;
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function DashboardShell({
  user,
  nav,
  eyebrow,
  title,
  titleFromNav = false,
  actions,
  venues,
  activeVenueId,
  venueStatus,
  children,
}: {
  user: { full_name: string; email: string };
  nav: ShellNavItem[];
  eyebrow: string;
  title: string;
  titleFromNav?: boolean;
  actions?: React.ReactNode;
  venues?: ShellVenue[];
  activeVenueId?: string;
  venueStatus?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [locale, setLocale] = React.useState<Locale>('en');
  const activeVenue = venues?.find((v) => v.id === activeVenueId);
  const dictionary = getDictionary(locale);

  React.useEffect(() => {
    const match = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${LOCALE_COOKIE}=`));
    const value = match ? decodeURIComponent(match.slice(LOCALE_COOKIE.length + 1)) : '';
    if (isLocale(value)) setLocale(value);

    const onLocaleChange = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (isLocale(detail)) setLocale(detail);
    };
    window.addEventListener('turfly:locale', onLocaleChange);
    return () => window.removeEventListener('turfly:locale', onLocaleChange);
  }, []);

  const resolvedNav = React.useMemo(() => {
    if (!activeVenueId) return nav;
    const auditHref = `/owner/venues/${activeVenueId}/audit`;
    if (nav.some((item) => item.href === auditHref)) return nav;
    const next = [...nav];
    const auditItem: ShellNavItem = {
      label: 'Audit log',
      href: auditHref,
      icon: 'audit',
      section: 'Operations',
    };
    const settingsIndex = next.findIndex((item) => item.section === 'Settings');
    if (settingsIndex > 0) next.splice(settingsIndex, 0, auditItem);
    else next.push(auditItem);
    return next;
  }, [nav, activeVenueId]);

  const isActive = (item: ShellNavItem) => {
    const [itemPath, itemQuery] = item.href.split('?');
    if (itemQuery) return pathname === itemPath;
    if (item.exact) return pathname === itemPath;
    if (activeVenueId) {
      const base = `/owner/venues/${activeVenueId}`;
      if (itemPath === `${base}/bookings`) {
        return (
          pathname.startsWith(`${base}/bookings`) ||
          pathname.startsWith(`${base}/customers`) ||
          pathname.startsWith('/owner/check-in')
        );
      }
      if (itemPath === `${base}/calendar`) {
        return (
          pathname.startsWith(`${base}/calendar`) ||
          pathname.startsWith(`${base}/pricing`) ||
          pathname.startsWith(`${base}/coupons`) ||
          pathname.startsWith(`${base}/promotions`)
        );
      }
      if (itemPath === `${base}/settings`) {
        return (
          pathname.startsWith(`${base}/settings`) ||
          pathname.startsWith(`${base}/photos`) ||
          pathname.startsWith(`${base}/staff`) ||
          pathname.startsWith(`${base}/audit`) ||
          pathname.startsWith(`${base}/reviews`) ||
          pathname.startsWith(`${base}/review-requests`)
        );
      }
      if (itemPath === `${base}/website`) {
        return pathname.startsWith(`${base}/website`);
      }
      if (itemPath === `${base}/payments/setup`) {
        return (
          pathname.startsWith(`${base}/payments`) ||
          pathname.startsWith(`${base}/finance`) ||
          pathname.startsWith(`${base}/cash`) ||
          pathname.startsWith(`${base}/expenses`) ||
          pathname.startsWith(`${base}/reports`) ||
          pathname.startsWith(`${base}/partners`)
        );
      }
    }
    if (pathname.startsWith('/platform-admin')) {
      if (itemPath === '/platform-admin/approvals') {
        return (
          pathname.startsWith('/platform-admin/approvals') ||
          pathname.startsWith('/platform-admin/support') ||
          pathname.startsWith('/platform-admin/operations')
        );
      }
      if (itemPath === '/platform-admin/venues') {
        return (
          pathname.startsWith('/platform-admin/venues') ||
          pathname.startsWith('/platform-admin/owners') ||
          pathname.startsWith('/platform-admin/players') ||
          pathname.startsWith('/platform-admin/domains')
        );
      }
      if (itemPath === '/platform-admin/subscriptions') {
        return (
          pathname.startsWith('/platform-admin/subscriptions') ||
          pathname.startsWith('/platform-admin/payments') ||
          pathname.startsWith('/platform-admin/refunds') ||
          pathname.startsWith('/platform-admin/plans')
        );
      }
      if (itemPath === '/platform-admin/security') {
        return (
          pathname.startsWith('/platform-admin/security') ||
          pathname.startsWith('/platform-admin/audit-logs') ||
          pathname.startsWith('/platform-admin/reviews') ||
          pathname.startsWith('/platform-admin/settings')
        );
      }
    }
    return pathname === itemPath || pathname.startsWith(itemPath + '/');
  };

  const isSubTabActive = (item: ShellNavItem) => {
    const [itemPath] = item.href.split('?');
    if (item.exact) return pathname === itemPath;
    if (pathname.startsWith('/platform-admin')) {
      if (itemPath === '/platform-admin/approvals') {
        return (
          pathname.startsWith('/platform-admin/approvals') ||
          pathname.startsWith('/platform-admin/support') ||
          pathname.startsWith('/platform-admin/operations')
        );
      }
      if (itemPath === '/platform-admin/venues') {
        return (
          pathname.startsWith('/platform-admin/venues') ||
          pathname.startsWith('/platform-admin/owners') ||
          pathname.startsWith('/platform-admin/players') ||
          pathname.startsWith('/platform-admin/domains')
        );
      }
      if (itemPath === '/platform-admin/subscriptions') {
        return (
          pathname.startsWith('/platform-admin/subscriptions') ||
          pathname.startsWith('/platform-admin/payments') ||
          pathname.startsWith('/platform-admin/refunds') ||
          pathname.startsWith('/platform-admin/plans')
        );
      }
      if (itemPath === '/platform-admin/security') {
        return (
          pathname.startsWith('/platform-admin/security') ||
          pathname.startsWith('/platform-admin/audit-logs') ||
          pathname.startsWith('/platform-admin/reviews') ||
          pathname.startsWith('/platform-admin/settings')
        );
      }
    }
    return pathname === itemPath || pathname.startsWith(itemPath + '/');
  };

  const activeNavItem = [...resolvedNav]
    .sort((a, b) => b.href.split('?')[0].length - a.href.split('?')[0].length)
    .find((item) => isActive(item));
  const resolvedTitle =
    titleFromNav && activeNavItem ? translateOwnerLabel(activeNavItem.label, dictionary) : title;

  const groups = React.useMemo(() => {
    const result: { section?: string; items: ShellNavItem[] }[] = [];
    for (const item of resolvedNav) {
      const current = result[result.length - 1];
      if (current && current.section === item.section) current.items.push(item);
      else result.push({ section: item.section, items: [item] });
    }
    return result;
  }, [resolvedNav]);

  const activeVenueTabGroup = React.useMemo(() => {
    if (!activeVenueId) return null;
    const base = `/owner/venues/${activeVenueId}`;
    if (
      pathname.startsWith(`${base}/bookings`) ||
      pathname.startsWith(`${base}/customers`)
    ) {
      return {
        label: 'Bookings',
        backHref: pathname.includes('/pass') ? `${base}/bookings` : undefined,
        backLabel: pathname.includes('/pass') ? 'Back to Bookings' : undefined,
        items: [
          { label: 'Bookings', href: `${base}/bookings`, icon: 'bookings' as ShellIcon, exact: true },
          { label: 'Players', href: `${base}/customers`, icon: 'customers' as ShellIcon },
          { label: 'Check-in', href: `/owner/check-in?venue=${activeVenueId}`, icon: 'passes' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith(`${base}/calendar`) ||
      pathname.startsWith(`${base}/pricing`) ||
      pathname.startsWith(`${base}/coupons`) ||
      pathname.startsWith(`${base}/promotions`)
    ) {
      return {
        label: 'Calendar',
        items: [
          { label: 'Schedule', href: `${base}/calendar`, icon: 'calendar' as ShellIcon, exact: true },
          { label: 'Pricing & Offers', href: `${base}/pricing`, icon: 'pricing' as ShellIcon },
          { label: 'Coupons', href: `${base}/coupons`, icon: 'coupons' as ShellIcon },
          { label: 'Promotions', href: `${base}/promotions`, icon: 'promotions' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith(`${base}/settings`) ||
      pathname.startsWith(`${base}/photos`) ||
      pathname.startsWith(`${base}/staff`) ||
      pathname.startsWith(`${base}/audit`) ||
      pathname.startsWith(`${base}/reviews`) ||
      pathname.startsWith(`${base}/review-requests`)
    ) {
      return {
        label: 'My Turf',
        items: [
          { label: 'Details & Hours', href: `${base}/settings`, icon: 'settings' as ShellIcon, exact: true },
          { label: 'Photos', href: `${base}/photos`, icon: 'photos' as ShellIcon },
          { label: 'Staff', href: `${base}/staff`, icon: 'staff' as ShellIcon },
          { label: 'Audit Log', href: `${base}/audit`, icon: 'audit' as ShellIcon },
          { label: 'Reviews', href: `${base}/reviews`, icon: 'reviews' as ShellIcon },
        ],
      };
    }
    if (pathname.startsWith(`${base}/website`)) {
      return {
        label: 'Website',
        backHref: pathname !== `${base}/website` ? `${base}/website` : undefined,
        backLabel: pathname !== `${base}/website` ? 'Back to Website' : undefined,
        items: [
          { label: 'Overview & QR', href: `${base}/website`, icon: 'website' as ShellIcon, exact: true },
          { label: 'Template Studio', href: `${base}/website/studio`, icon: 'settings' as ShellIcon },
          { label: 'Live Preview', href: `${base}/website/preview`, icon: 'overview' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith(`${base}/payments`) ||
      pathname.startsWith(`${base}/finance`) ||
      pathname.startsWith(`${base}/cash`) ||
      pathname.startsWith(`${base}/expenses`) ||
      pathname.startsWith(`${base}/reports`) ||
      pathname.startsWith(`${base}/partners`)
    ) {
      return {
        label: 'Payments',
        items: [
          { label: 'Razorpay Setup', href: `${base}/payments/setup`, icon: 'payments' as ShellIcon, exact: true },
          { label: 'Subscription', href: `${base}/payments/subscription`, icon: 'pricing' as ShellIcon },
          { label: 'Cash & Closing', href: `${base}/cash`, icon: 'cash' as ShellIcon },
          { label: 'Ledger & Reports', href: `${base}/finance`, icon: 'finance' as ShellIcon },
          { label: 'UPI Queue', href: `${base}/payments/upi-queue`, icon: 'passes' as ShellIcon },
        ],
      };
    }
    return null;
  }, [activeVenueId, pathname]);

  const activePlatformAdminTabGroup = React.useMemo(() => {
    if (!pathname.startsWith('/platform-admin')) return null;
    if (
      pathname.startsWith('/platform-admin/approvals') ||
      pathname.startsWith('/platform-admin/support') ||
      pathname.startsWith('/platform-admin/operations')
    ) {
      return {
        label: 'Approvals & Ops',
        items: [
          { label: 'Approvals', href: '/platform-admin/approvals', icon: 'passes' as ShellIcon },
          { label: 'Support', href: '/platform-admin/support', icon: 'lookup' as ShellIcon },
          { label: 'Operations', href: '/platform-admin/operations', icon: 'overview' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith('/platform-admin/venues') ||
      pathname.startsWith('/platform-admin/owners') ||
      pathname.startsWith('/platform-admin/players') ||
      pathname.startsWith('/platform-admin/domains')
    ) {
      return {
        label: 'Supply & Users',
        items: [
          { label: 'Venues', href: '/platform-admin/venues', icon: 'venues' as ShellIcon },
          { label: 'Owners', href: '/platform-admin/owners', icon: 'staff' as ShellIcon },
          { label: 'Players', href: '/platform-admin/players', icon: 'profile' as ShellIcon },
          { label: 'Domains', href: '/platform-admin/domains', icon: 'website' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith('/platform-admin/subscriptions') ||
      pathname.startsWith('/platform-admin/payments') ||
      pathname.startsWith('/platform-admin/refunds') ||
      pathname.startsWith('/platform-admin/plans')
    ) {
      return {
        label: 'Billing',
        items: [
          { label: 'Subscriptions', href: '/platform-admin/subscriptions', icon: 'payments' as ShellIcon },
          { label: 'Payments', href: '/platform-admin/payments', icon: 'bookings' as ShellIcon },
          { label: 'Refunds', href: '/platform-admin/refunds', icon: 'audit' as ShellIcon },
          { label: 'Plans', href: '/platform-admin/plans', icon: 'pricing' as ShellIcon },
        ],
      };
    }
    if (
      pathname.startsWith('/platform-admin/security') ||
      pathname.startsWith('/platform-admin/audit-logs') ||
      pathname.startsWith('/platform-admin/reviews') ||
      pathname.startsWith('/platform-admin/settings')
    ) {
      return {
        label: 'Security & Trust',
        items: [
          { label: 'Security', href: '/platform-admin/security', icon: 'audit' as ShellIcon },
          { label: 'Audit Logs', href: '/platform-admin/audit-logs', icon: 'reports' as ShellIcon },
          { label: 'Reviews', href: '/platform-admin/reviews', icon: 'reviews' as ShellIcon },
          { label: 'Settings', href: '/platform-admin/settings', icon: 'settings' as ShellIcon },
        ],
      };
    }
    return null;
  }, [pathname]);

  const activeSubTabGroup: {
    label: string;
    backHref?: string;
    backLabel?: string;
    items: ShellNavItem[];
  } | null = activeVenueTabGroup ?? activePlatformAdminTabGroup;

  const bottomNav = React.useMemo(() => {
    if (pathname.startsWith('/account')) {
      return [
        { label: 'Home', href: '/account', icon: 'overview' as ShellIcon, exact: true },
        { label: 'Bookings', href: '/account/bookings', icon: 'passes' as ShellIcon },
        { label: 'Saved', href: '/account/saved', icon: 'venues' as ShellIcon },
        { label: 'Profile', href: '/account/profile', icon: 'profile' as ShellIcon },
      ];
    }
    if (pathname.startsWith('/platform-admin') || pathname.startsWith('/admin')) {
      return resolvedNav.slice(0, 5).map((item) => ({
        label: item.label.split(' ')[0] || item.label,
        href: item.href,
        icon: item.icon,
        exact: item.exact,
      }));
    }
    if (activeVenueId) {
      return [
        { label: 'Bookings', href: `/owner/venues/${activeVenueId}/bookings`, icon: 'bookings' as ShellIcon },
        { label: 'Calendar', href: `/owner/venues/${activeVenueId}/calendar`, icon: 'calendar' as ShellIcon },
        { label: 'My Turf', href: `/owner/venues/${activeVenueId}/settings`, icon: 'venues' as ShellIcon },
        { label: 'Website', href: `/owner/venues/${activeVenueId}/website`, icon: 'website' as ShellIcon },
        { label: 'Payments', href: `/owner/venues/${activeVenueId}/payments/setup`, icon: 'payments' as ShellIcon },
      ];
    }
    return [
      { label: 'Overview', href: '/owner/dashboard', icon: 'overview' as ShellIcon, exact: true },
      { label: 'Check-in', href: '/owner/check-in', icon: 'passes' as ShellIcon },
      { label: 'Venues', href: '/owner/venues', icon: 'venues' as ShellIcon },
      { label: 'Plan', href: '/owner/subscription', icon: 'payments' as ShellIcon },
    ];
  }, [activeVenueId, pathname, resolvedNav]);

  const SidebarBody = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-border px-5">
        <TurflyLogo />
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        {groups.map((group, groupIndex) => (
          <div key={group.section ?? `group-${groupIndex}`} className={groupIndex > 0 ? 'mt-6' : undefined}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {group.section ?? 'Workspace'}
            </p>
            <nav aria-label={group.section ?? 'Workspace'} className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors lg:min-h-10',
                      focusRing,
                      active
                        ? 'bg-primary/[0.07] text-primary'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                    )}
                  >
                    <Icon className={cn('size-4', active ? 'text-primary' : 'text-muted-foreground/70 group-hover:text-foreground')} />
                    {translateOwnerLabel(item.label, dictionary)}
                    {active && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        {venues && venues.length > 0 && (
          <div className="mt-7">
            <div className="flex items-center justify-between gap-2 px-3 pb-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Your venues</p>
              <Link href="/owner/venues/new" className={cn('grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary lg:size-9', focusRing)} aria-label="Add venue">
                <Plus className="size-4" />
              </Link>
            </div>
            <div className="space-y-0.5">
              {venues.map((v) => (
                <Link
                  key={v.id}
                  href={`/owner/venues/${v.id}/calendar`}
                  onClick={() => setMobileOpen(false)}
                  aria-current={v.id === activeVenueId ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors lg:min-h-10',
                    focusRing,
                    v.id === activeVenueId ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                  )}
                >
                  <span className={cn('size-1.5 shrink-0 rounded-full', v.status === 'approved' ? 'bg-primary' : v.status === 'pending_review' ? 'bg-amber-500' : v.status === 'draft' ? 'bg-muted-foreground/40' : 'bg-destructive')} />
                  <span className="truncate">{v.name}</span>
                  <span className="sr-only">{v.status.replace(/_/g, ' ')}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 sm:hidden">
          <OwnerPreferences />
          <ThemeToggle />
        </div>
        <div className="flex items-center gap-3 rounded-lg p-2">
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">{user.full_name.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{user.full_name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <form action={signOut}>
            <button type="submit" aria-label="Sign out" className={cn('grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive', focusRing)}>
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
        <Link href="/" className={cn('mt-1 flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-primary lg:min-h-10', focusRing)}>
          <ExternalLink className="size-3.5" /> Back to bookturfly.in
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh overflow-x-clip bg-background lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <a
        href="#main-content"
        className={cn(
          'sr-only z-50 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm',
          'focus:not-sr-only focus:fixed focus:left-4 focus:top-4',
          focusRing
        )}
      >
        Skip to content
      </a>

      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-card lg:block">{SidebarBody}</aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <span aria-hidden className="bt-progressive-blur-top absolute inset-x-0 top-full h-3.5" />
          <div className="flex min-h-16 items-center justify-between gap-2 px-3.5 py-2 sm:px-6 lg:px-10">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {activeVenue ? (
                <>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className={cn('flex min-h-11 min-w-0 max-w-[180px] items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-left transition-colors hover:border-primary/40 min-[390px]:max-w-[220px] sm:max-w-[280px] sm:gap-2.5 sm:px-3', focusRing)}>
                        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
                          {activeVenue.name.slice(0, 1)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{activeVenue.name}</span>
                          <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{venueStatus?.replace(/_/g, ' ') || 'venue'}</span>
                        </span>
                        <ChevronDown className="ml-0.5 size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64">
                      <DropdownMenuLabel>Switch venue</DropdownMenuLabel>
                      {venues?.map((v) => (
                        <DropdownMenuItem key={v.id} asChild>
                          <Link href={`/owner/venues/${v.id}/calendar`}>
                            <span className={cn('size-1.5 rounded-full', v.status === 'approved' ? 'bg-primary' : 'bg-amber-500')} />
                            <span className="flex-1 truncate">{v.name}</span>
                            {v.id === activeVenueId && <Check className="size-3.5 text-primary" />}
                          </Link>
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/owner/venues/new"><Plus /> Add a venue</Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <h1 className="hidden min-w-0 flex-1 truncate font-display text-sm font-semibold leading-tight text-foreground sm:block lg:hidden">
                    {resolvedTitle}
                  </h1>
                </>
              ) : (
                <div className="min-w-0 lg:hidden">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
                  <h1 className="truncate font-display text-base font-semibold leading-tight text-foreground">{resolvedTitle}</h1>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {pathname.startsWith('/owner') && <NotificationBell />}
              <div className="hidden items-center gap-1.5 sm:flex">
                <OwnerPreferences />
                <ThemeToggle />
              </div>
              {actions}
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-6xl px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:py-8 lg:pb-10">
            {activeVenue && resolvedTitle ? (
              <div className="mb-3 flex items-center justify-between gap-2 sm:hidden">
                <h1 className="truncate font-display text-lg font-bold tracking-tight text-foreground">
                  {resolvedTitle}
                </h1>
                <Link
                  href="/owner/dashboard"
                  className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  All turfs
                </Link>
              </div>
            ) : null}
            {activeSubTabGroup?.backHref ? (
              <div className="mb-3">
                <Link
                  href={activeSubTabGroup.backHref}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary',
                    focusRing
                  )}
                >
                  ← {activeSubTabGroup.backLabel}
                </Link>
              </div>
            ) : null}
            {activeSubTabGroup && activeSubTabGroup.items.length > 0 && (
              <nav
                aria-label={`${activeSubTabGroup.label} sections`}
                className="mb-5 -mx-4 border-b border-border px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
              >
                <MomentumStrip innerClassName="flex w-max items-stretch gap-1 pb-px">
                  <ul className="flex w-max items-stretch gap-1">
                    {activeSubTabGroup.items.map((item) => {
                      const Icon = ICONS[item.icon];
                      const active = isSubTabActive(item);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'bt-toggle-squash inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-t-lg border-b-2 px-3 text-[13px] font-semibold transition-colors',
                              focusRing,
                              active
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                            )}
                          >
                            <Icon className="size-4 shrink-0" aria-hidden />
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </MomentumStrip>
              </nav>
            )}
            {(activeVenue || resolvedTitle) && (
              <div className="mb-6 hidden border-b border-border pb-5 lg:block">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
                <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-foreground">{activeVenue ? activeVenue.name : resolvedTitle}</h1>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      <div
        aria-hidden
        className="bt-progressive-blur-bottom fixed inset-x-0 bottom-0 z-30 h-20 lg:hidden"
      />
      <nav
        aria-label="Primary"
        className="bt-liquid-glass fixed inset-x-3 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 rounded-[26px] border border-border/70 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {bottomNav.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(item);
            return (
              <li key={item.label} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'bt-toggle-squash flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-semibold',
                    focusRing,
                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'bt-toggle-squash grid h-7 w-10 place-items-center rounded-full min-[375px]:w-11',
                      active ? 'bt-glass-pill text-primary' : 'bg-transparent'
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="max-w-full truncate px-0.5">{item.label}</span>
                </Link>
              </li>
            );
          })}
          {bottomNav.length < 5 ? (
            <li className="min-w-0">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'bt-toggle-squash flex min-h-14 w-full flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground',
                      focusRing
                    )}
                    aria-label="Open full menu"
                  >
                    <span className="grid h-7 w-10 place-items-center rounded-full min-[375px]:w-11">
                      <Menu className="size-4" aria-hidden />
                    </span>
                    <span className="max-w-full truncate px-0.5">More</span>
                  </button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[min(88vw,320px)] max-w-[88vw] p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
                  <SheetHeader className="sr-only"><SheetTitle>Navigation</SheetTitle></SheetHeader>
                  {SidebarBody}
                </SheetContent>
              </Sheet>
            </li>
          ) : null}
        </ul>
      </nav>
    </div>
  );
}
