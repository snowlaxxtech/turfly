'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Menu,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  ChevronDown,
  Home,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Rocket,
  Smartphone,
  User2,
  Wrench,
} from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/marketing/LanguageSwitcher';
import { ScrollProgress } from '@/components/shell/ScrollProgress';
import { getDictionary, type Locale } from '@/i18n';
import { LOCALE_COOKIE, isLocale } from '@/i18n/config';
import { signOut } from '@/app/auth/auth-actions';
import { WhatsAppActionButton } from '@/components/common/WhatsAppAction';
import { BRAND_CONFIG } from '@/config/brand';
import { businessEmailHref, businessPhoneHref, SITE_CONFIG, whatsappHref } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export function TurflyLogo({ className, compact = false, light = false }: { className?: string; compact?: boolean; light?: boolean }) {
  const markSize = compact ? 'size-7' : 'size-8';
  const textSize = compact ? 'text-[17px]' : 'text-[19px]';
  return (
    <Link href="/" className={cn('group inline-flex min-h-11 items-center gap-2', className)} aria-label="BookTurfly home">
      <Image
        src="/brand/turfly-mark.svg"
        alt="BookTurfly logo"
        title="BookTurfly"
        width={36}
        height={36}
        priority
        unoptimized
        className={cn(markSize, 'shrink-0')}
      />
      <span
        className={cn(
          'font-display font-bold leading-none tracking-[-0.03em]',
          textSize,
          light ? 'text-white' : 'text-foreground'
        )}
      >
        BookTurfly
      </span>
    </Link>
  );
}

const DESKTOP_NAV = [
  { href: '/#live-preview', label: 'Live Demo', icon: Smartphone },
  ...(BRAND_CONFIG.showPublicPricing ? [{ href: '/#pricing', label: 'Pricing', icon: IndianRupee }] : []),
  { href: '/tools', label: 'Free Tools', icon: Wrench },
] as const;

const MARKETING_ROOTS = [
  '/for-owners',
  '/how-it-works',
  '/tools',
  '/faq',
  '/about',
  '/contact',
  '/blog',
  '/compare',
  '/turf-booking-software',
  '/box-cricket-booking-software',
  '/vs',
  '/playo-pricing',
  '/hudle-pricing',
  '/district-play-pricing',
  '/authors',
  '/demo-website',
  '/demo',
];

function isMarketingPath(pathname: string): boolean {
  return pathname === '/' || MARKETING_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

function readLocaleCookie(): Locale | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  const value = match ? decodeURIComponent(match[1]) : null;
  return isLocale(value) ? value : null;
}

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(href + '/');
}

export function PublicNavbar({
  user = null,
  locale,
  showLanguage,
  isPlatformAdmin = false,
  hasVenues = false,
}: {
  user?: { full_name: string; email?: string } | null;
  locale?: Locale;
  showLanguage?: boolean;
  isPlatformAdmin?: boolean;
  hasVenues?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [cookieLocale, setCookieLocale] = React.useState<Locale>(locale ?? 'en');
  const activeLocale = cookieLocale;
  const marketingPath = isMarketingPath(pathname);
  const copy = getDictionary(marketingPath ? activeLocale : 'en').marketing.nav;
  const languageVisible = showLanguage ?? marketingPath;

  React.useEffect(() => {
    if (locale) {
      setCookieLocale(locale);
      return;
    }
    const stored = readLocaleCookie();
    if (stored) setCookieLocale(stored);
  }, [locale]);

  const waUrl = whatsappHref('Hi BookTurfly, I want to launch my turf booking website.');
  const accountPrimaryHref = isPlatformAdmin
    ? '/platform-admin/overview'
    : hasVenues
      ? '/owner/dashboard'
      : '/account/bookings';

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-card/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl print:hidden">
        <span aria-hidden className="bt-progressive-blur-top absolute inset-x-0 top-full h-4" />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[70] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <div className="container-wide flex h-15 items-center justify-between gap-2 sm:h-16 sm:gap-4">
          <div className="flex min-w-0 items-center gap-4 lg:gap-7">
            <TurflyLogo compact className="min-w-0 shrink sm:hidden" />
            <TurflyLogo className="hidden min-w-0 shrink sm:inline-flex" />

            {/* Desktop Primary Navigation with Live Site Preview & Owner Console Demo */}
            <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
              {DESKTOP_NAV.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'bt-toggle-squash relative inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
                      active
                        ? 'bt-glass-pill text-primary'
                        : 'text-foreground/80 hover:bg-muted/70 hover:text-foreground'
                    )}
                  >
                    <Icon className={cn('size-3.5', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Compact 1-slot language dropdown on desktop only; removed from mobile header */}
            {languageVisible ? (
              <div className="hidden lg:inline-flex">
                <LanguageSwitcher
                  variant="menu"
                  value={activeLocale}
                  onChange={setCookieLocale}
                  ariaLabel={copy.language}
                />
              </div>
            ) : null}

            <div className="hidden lg:inline-flex">
              <ThemeToggle />
            </div>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 gap-2 rounded-full border-border bg-secondary/60 pl-1.5 pr-3 hover:bg-secondary"
                    aria-label="Account menu"
                  >
                    <Avatar className="size-7">
                      <AvatarFallback className="bg-primary text-[11px] font-bold text-primary-foreground">
                        {user.full_name.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-[84px] truncate text-xs font-bold text-foreground sm:max-w-28">
                      {user.full_name.split(' ')[0]}
                    </span>
                    <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
                  <DropdownMenuLabel className="normal-case tracking-normal">
                    <span className="block truncate text-xs font-bold text-foreground">{user.full_name}</span>
                    <span className="block truncate text-[11px] font-medium normal-case tracking-normal text-muted-foreground">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isPlatformAdmin ? (
                    <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                      <Link href="/platform-admin/overview"><LayoutDashboard /> Platform admin</Link>
                    </DropdownMenuItem>
                  ) : null}
                  {hasVenues ? (
                    <>
                      <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                        <Link href="/owner/dashboard"><LayoutDashboard /> {copy.ownerConsole}</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                        <Link href="/account/bookings"><CalendarCheck2 /> My bookings</Link>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <>
                      <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                        <Link href="/account/bookings"><CalendarCheck2 /> My bookings</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                        <Link href="/owner/dashboard"><LayoutDashboard /> {copy.ownerConsole}</Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuItem asChild className="min-h-11 rounded-xl">
                    <Link href="/account/profile"><User2 /> Profile</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <form action={signOut}>
                    <button type="submit" className="flex min-h-11 w-full cursor-default select-none items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-destructive outline-none transition-colors hover:bg-destructive/10">
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </form>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  href="/owner/login"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3.5 text-xs font-bold text-foreground transition-colors hover:bg-secondary active:scale-95 sm:px-4 sm:text-[13px]"
                >
                  <User2 className="size-3.5 text-primary" aria-hidden />
                  Owner Login
                </Link>
                {waUrl ? (
                  <WhatsAppActionButton
                    href={waUrl}
                    location="navbar_desktop"
                    className="hidden min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-bold text-primary-foreground transition-colors hover:bg-primary/90 lg:inline-flex"
                  >
                    <MessageCircle className="size-3.5" aria-hidden />
                    WhatsApp Us
                  </WhatsAppActionButton>
                ) : (
                  <ButtonLink
                    href="/owner/signup"
                    variant="default"
                    size="sm"
                    className="hidden min-h-10 rounded-full bg-primary px-4 text-[13px] font-bold text-primary-foreground hover:bg-primary/90 lg:inline-flex"
                  >
                    Get Started
                  </ButtonLink>
                )}
              </>
            )}

            {/* Mobile-First Native App Action Sheet */}
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-full border border-border/70 bg-background/70 lg:hidden"
                  aria-label={copy.menu}
                >
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="flex w-[min(90vw,360px)] max-w-[90vw] flex-col p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
              >
                <SheetHeader className="border-b border-border px-4 py-3.5">
                  <SheetTitle><TurflyLogo compact /></SheetTitle>
                </SheetHeader>

                <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                  {/* Account / Quick Launch App Card */}
                  {user ? (
                    <div className="rounded-2xl border border-border bg-secondary/50 p-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-10">
                          <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                            {user.full_name.slice(0, 1).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-foreground">{user.full_name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link
                          href={accountPrimaryHref}
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground"
                        >
                          <LayoutDashboard className="size-3.5" aria-hidden />
                          {hasVenues ? 'Owner Desk' : 'Bookings'}
                        </Link>
                        <Link
                          href="/account/profile"
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground"
                        >
                          <User2 className="size-3.5" aria-hidden />
                          Profile
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-primary/25 bg-primary/[0.06] p-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                        Live in 2-3 hours · 0% Commission
                      </p>
                      <p className="mt-1 font-display text-base font-bold text-foreground">
                        Launch your turf booking site today.
                      </p>
                      <div className="mt-3 flex flex-col gap-2">
                        <Link
                          href="/owner/signup"
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-xs"
                        >
                          Create Turf Site <ArrowRight className="size-3.5" aria-hidden />
                        </Link>
                        <Link
                          href="/login"
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground"
                        >
                          Sign in (Owner or Player)
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Interactive Live Demos */}
                  <div className="space-y-2">
                    <p className="px-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">
                      Try Interactive Demos
                    </p>
                    <Link
                      href="/demo/console"
                      onClick={() => setOpen(false)}
                      className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/40 active:scale-[0.99]"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                        <LayoutDashboard className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-foreground">Try Live Owner Console</p>
                        <p className="text-[11px] text-muted-foreground">Walk-in grid, price matrix &amp; cash desk</p>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>

                    <Link
                      href="/demo-website"
                      onClick={() => setOpen(false)}
                      className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/40 active:scale-[0.99]"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                        <Smartphone className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-foreground">Live Website Preview</p>
                        <p className="text-[11px] text-muted-foreground">Explore all 8 turf booking themes</p>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </div>

                  {/* Compact 2x2 App Quick Actions */}
                  <div className="space-y-2">
                    <p className="px-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">
                      Quick Actions
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href="/for-owners#pricing"
                        onClick={() => setOpen(false)}
                        className="flex min-h-14 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-xs font-bold text-foreground transition-colors hover:border-primary/40"
                      >
                        <IndianRupee className="size-4 text-primary" aria-hidden />
                        <span>Pricing &amp; Plans</span>
                      </Link>
                      <Link
                        href="/tools"
                        onClick={() => setOpen(false)}
                        className="flex min-h-14 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-xs font-bold text-foreground transition-colors hover:border-primary/40"
                      >
                        <Wrench className="size-4 text-primary" aria-hidden />
                        <span>Free Tools</span>
                      </Link>
                      <Link
                        href="/booking/lookup"
                        onClick={() => setOpen(false)}
                        className="flex min-h-14 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-xs font-bold text-foreground transition-colors hover:border-primary/40"
                      >
                        <KeyRound className="size-4 text-primary" aria-hidden />
                        <span>Find My Pass</span>
                      </Link>
                      {waUrl ? (
                        <WhatsAppActionButton
                          href={waUrl}
                          location="navbar_mobile_sheet"
                          onAfterClick={() => setOpen(false)}
                          className="flex min-h-14 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-left text-xs font-bold text-foreground transition-colors hover:border-primary/40"
                        >
                          <MessageCircle className="size-4 text-primary" aria-hidden />
                          <span>WhatsApp Us</span>
                        </WhatsAppActionButton>
                      ) : (
                        <Link
                          href="/contact"
                          onClick={() => setOpen(false)}
                          className="flex min-h-14 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-xs font-bold text-foreground transition-colors hover:border-primary/40"
                        >
                          <Phone className="size-4 text-primary" aria-hidden />
                          <span>Contact</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact Preferences Bar (Language Dropdown + Theme + Sign out) */}
                <div className="mt-auto border-t border-border bg-card px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    {languageVisible ? (
                      <LanguageSwitcher
                        variant="menu"
                        value={activeLocale}
                        onChange={setCookieLocale}
                        ariaLabel={copy.language}
                      />
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground">Appearance</span>
                    )}
                    <div className="flex items-center gap-2">
                      <ThemeToggle />
                      {user ? (
                        <form action={signOut}>
                          <button
                            type="submit"
                            aria-label="Sign out"
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-destructive/30 px-3 text-xs font-bold text-destructive hover:bg-destructive/10"
                          >
                            <LogOut className="size-3.5" aria-hidden /> Sign out
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
        <ScrollProgress />
      </header>

      {/* Native iOS/Android Style Bottom Navigation Bar for Mobile */}
      <PublicMobileTabBar
        pathname={pathname}
        user={user}
        accountHref={accountPrimaryHref}
      />
    </>
  );
}

function PublicMobileTabBar({
  pathname,
  user,
  accountHref,
}: {
  pathname: string;
  user: { full_name: string; email?: string } | null;
  accountHref: string;
}) {
  // Dedicated full-screen console/venue pages manage their own app bottom dock.
  if (
    pathname.startsWith('/demo/console') ||
    pathname.startsWith('/owner') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/platform-admin') ||
    pathname.startsWith('/t/')
  ) {
    return null;
  }

  const tabs = [
    { label: 'Home', href: '/', icon: Home, exact: true },
    { label: 'Live Site', href: '/demo-website', icon: Smartphone, exact: false },
    { label: 'Console', href: '/demo/console', icon: LayoutDashboard, exact: false },
    { label: 'Tools', href: '/tools', icon: Wrench, exact: false },
    user
      ? { label: 'Account', href: accountHref, icon: User2, exact: false }
      : { label: 'Launch', href: '/owner/signup', icon: Rocket, exact: false },
  ] as const;

  return (
    <>
      <div
        aria-hidden
        className="bt-progressive-blur-bottom fixed inset-x-0 bottom-0 z-30 h-20 lg:hidden"
      />
      <nav
        aria-label="Mobile app navigation"
        className="bt-liquid-glass fixed inset-x-3 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 rounded-[26px] border border-border/70 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact ? pathname === tab.href : isActive(pathname, tab.href);
            const isCta = !user && tab.href === '/owner/signup';
            return (
              <li key={tab.label} className="min-w-0">
                <Link
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'bt-toggle-squash flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-bold',
                    active
                      ? 'text-primary'
                      : isCta
                        ? 'text-primary'
                        : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'bt-toggle-squash grid h-7 w-11 place-items-center rounded-full',
                      active
                        ? 'bt-glass-pill text-primary'
                        : isCta
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'bg-transparent'
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

const FOOTER_COLS: { titleKey: 'owners' | 'bookingHelp' | 'platform'; links: { label: string; href: string }[] }[] = [
  {
    titleKey: 'owners',
    links: [
      { label: 'For turf owners', href: '/for-owners' },
      { label: 'Register a turf', href: '/owner/signup' },
      { label: 'Owner sign-in', href: '/owner/login' },
      { label: 'Live website preview', href: '/demo-website' },
      { label: 'Owner console demo', href: '/demo/console' },
      { label: 'Commission vs flat fee', href: '/compare/commission-vs-flat-fee' },
      { label: 'BookTurfly vs Playo', href: '/vs/playo' },
      { label: 'BookTurfly vs Hudle', href: '/vs/hudle' },
      { label: 'Turf software by city', href: '/turf-booking-software' },
      { label: 'Box cricket software', href: '/box-cricket-booking-software' },
      { label: 'Free owner tools', href: '/tools' },
      { label: 'Squad cost splitter', href: '/tools/squad-cost-splitter' },
      { label: 'Tournament bracket', href: '/tools/tournament-bracket' },
    ],
  },
  {
    titleKey: 'bookingHelp',
    links: [
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Published turfs', href: '/venues' },
      { label: 'Find my booking', href: '/booking/lookup' },
      { label: 'For players', href: '/for-players' },
      { label: 'Owner guides & blog', href: '/blog' },
      { label: 'Editorial team', href: '/authors/bookturfly-team' },
      { label: 'FAQ', href: '/faq' },
    ],
  },
  {
    titleKey: 'platform',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
      { label: 'Cookies', href: '/cookies' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
      { label: 'Refunds', href: '/refund' },
      { label: 'Grievance', href: '/grievance' },
    ],
  },
];

export function PublicFooter({ locale = 'en' }: { locale?: Locale }) {
  const copy = getDictionary(locale).marketing.footer;
  const waUrl = whatsappHref();
  return (
    <footer className="relative mt-auto overflow-hidden border-t border-border bg-card print:hidden">
      <div className="container-wide relative z-10 grid gap-9 py-12 sm:grid-cols-2 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-8 md:py-14">
        <div className="max-w-sm sm:col-span-2 md:col-span-1">
          <TurflyLogo />
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-muted-foreground">{copy.tagline}</p>
          <div className="mt-4 flex flex-col gap-1">
            <a
              href={businessPhoneHref()}
              className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-foreground transition-colors hover:text-primary lg:min-h-0 lg:py-1"
            >
              <Phone className="size-3.5 shrink-0 text-primary" aria-hidden />
              <span className="tabular-nums">{SITE_CONFIG.businessPhoneDisplay}</span>
            </a>
            <a
              href={businessEmailHref()}
              className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-foreground transition-colors hover:text-primary lg:min-h-0 lg:py-1"
            >
              <Mail className="size-3.5 shrink-0 text-primary" aria-hidden />
              <span className="break-all">{SITE_CONFIG.businessEmail}</span>
            </a>
            {waUrl ? (
              <WhatsAppActionButton
                href={waUrl}
                location="footer"
                className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary lg:min-h-0 lg:py-1"
              >
                <MessageCircle className="size-3.5 shrink-0 text-primary" aria-hidden />
                <span>WhatsApp BookTurfly</span>
              </WhatsAppActionButton>
            ) : null}
          </div>
          <div className="mt-4 inline-flex items-center gap-2 border border-border bg-background px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            {copy.builtFor}
          </div>
        </div>
        {FOOTER_COLS.map((col) => (
          <nav key={col.titleKey} aria-labelledby={`footer-${col.titleKey}`}>
            <h3 id={`footer-${col.titleKey}`} className="eyebrow text-muted-foreground">{copy[col.titleKey]}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-5 sm:grid-cols-1">
              {col.links.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="group inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary lg:min-h-0 lg:py-1">
                    {l.label}
                    <ArrowUpRight className="size-3 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-60" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="container-wide relative z-10 border-t border-border bg-card py-5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-6">
        <p className="mb-3 text-[11px] leading-5 text-muted-foreground">
          BookTurfly allows venue owners and sports players to sign in with their Google account to manage turf calendars, view booking history, and receive booking confirmations.{' '}
          <Link
            href="/privacy"
            className="font-semibold text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
          >
            Privacy policy
          </Link>
          .
        </p>
        <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
          <p className="text-[11px] font-medium text-muted-foreground">&copy; {new Date().getFullYear()} {copy.rights}</p>
          <p className="text-[11px] font-medium text-muted-foreground">Conflict-checked slots / Secure holds / Pay at venue</p>
        </div>
      </div>
    </footer>
  );
}
