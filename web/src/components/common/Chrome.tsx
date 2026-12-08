'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, ArrowUpRight, CalendarCheck2, LayoutDashboard, LogOut, User2, ChevronDown, Mail, Phone, MessageCircle } from 'lucide-react';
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
import { businessEmailHref, businessPhoneHref, SITE_CONFIG, whatsappHref } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export function TurflyLogo({ className, compact = false, light = false }: { className?: string; compact?: boolean; light?: boolean }) {
  const markSize = compact ? 'size-7' : 'size-8';
  const textSize = compact ? 'text-[17px]' : 'text-[19px]';
  return (
    <Link href="/" className={cn('group inline-flex min-h-11 items-center gap-2', className)} aria-label="BookTurfly home">
      <Image
        src="/brand/turfly-mark.svg"
        alt=""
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

const NAV = [
  { href: '/for-owners', key: 'forOwners' },
  { href: '/how-it-works', key: 'howItWorks' },
  { href: '/tools', key: 'ownerTools' },
  { href: '/contact', key: 'contact' },
] as const;

const SECONDARY_NAV = [
  { href: '/demo-website', label: 'Live demo' },
  { href: '/compare/commission-vs-flat-fee', label: 'Commission math' },
  { href: '/turf-booking-software', label: 'Cities & software' },
  { href: '/blog', label: 'Owner guides' },
  { href: '/faq', label: 'FAQ' },
  { href: '/about', label: 'About' },
  { href: '/booking/lookup', label: 'Find my booking' },
] as const;

const MARKETING_ROOTS = ['/for-owners', '/how-it-works', '/tools', '/faq', '/about', '/contact', '/blog', '/compare', '/turf-booking-software', '/authors'];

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
  user,
  locale,
  showLanguage,
  isPlatformAdmin = false,
  hasVenues = false,
}: {
  user: { full_name: string; email?: string } | null;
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

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[70] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <div className="container-wide flex h-16 items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center gap-4 lg:gap-8">
          <TurflyLogo compact className="min-w-0 shrink sm:hidden" />
          <TurflyLogo className="hidden min-w-0 shrink sm:inline-flex" />
          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                className={cn(
                  'relative inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold transition-colors',
                  isActive(pathname, item.href)
                    ? 'bg-primary/10 text-primary'
                    : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                )}
              >
                {copy[item.key]}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {languageVisible ? (
            <LanguageSwitcher
              variant="pills"
              value={activeLocale}
              onChange={setCookieLocale}
              ariaLabel={copy.language}
            />
          ) : null}
          <div className="hidden lg:inline-flex">
            <ThemeToggle />
          </div>
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 rounded-xl pl-1.5 pr-3">
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-primary text-[10px] text-primary-foreground">
                      {user.full_name.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-24 truncate sm:inline">{user.full_name.split(' ')[0]}</span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="normal-case tracking-normal">
                  <span className="block truncate text-xs font-bold text-foreground">{user.full_name}</span>
                  <span className="block truncate text-[11px] font-medium normal-case tracking-normal text-muted-foreground">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {isPlatformAdmin ? (
                  <DropdownMenuItem asChild>
                    <Link href="/platform-admin/overview"><LayoutDashboard /> Platform admin</Link>
                  </DropdownMenuItem>
                ) : null}
                {hasVenues ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/owner/dashboard"><LayoutDashboard /> {copy.ownerConsole}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/account/bookings"><CalendarCheck2 /> My bookings</Link>
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/account/bookings"><CalendarCheck2 /> My bookings</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/owner/dashboard"><LayoutDashboard /> {copy.ownerConsole}</Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/account/profile"><User2 /> Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <form action={signOut}>
                  <button type="submit" className="flex w-full cursor-default select-none items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-destructive outline-none transition-colors hover:bg-destructive/10">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Link
                href="/owner/login"
                className="inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-semibold text-foreground/85 transition-colors hover:bg-muted hover:text-foreground sm:px-3 sm:text-[13px]"
              >
                Sign in
              </Link>
              <ButtonLink
                href="/owner/signup"
                variant="default"
                size="sm"
                className="hidden min-h-10 rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground hover:bg-primary/90 lg:inline-flex"
              >
                Get started
              </ButtonLink>
            </>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 lg:hidden" aria-label={copy.menu}>
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-[min(88vw,340px)] max-w-[88vw] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
              <SheetHeader className="border-b border-border">
                <SheetTitle><TurflyLogo /></SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto">
                <nav aria-label="Primary" className="flex flex-col gap-1 p-4">
                  {NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                      className={cn(
                        'flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-semibold transition-colors',
                        isActive(pathname, item.href) ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted'
                      )}
                    >
                      {copy[item.key]}
                      <ArrowUpRight className="size-4 opacity-40" />
                    </Link>
                  ))}
                </nav>
                <div className="border-t border-border px-4 py-4">
                  <p className="eyebrow text-muted-foreground">{copy.more}</p>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    {SECONDARY_NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="flex min-h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                  {languageVisible ? (
                    <div className="mt-3 border-t border-border pt-3">
                      <p className="mb-1 text-[13px] font-semibold text-muted-foreground">{copy.language}</p>
                      <LanguageSwitcher
                        variant="inline"
                        value={activeLocale}
                        onChange={setCookieLocale}
                        ariaLabel={copy.language}
                      />
                    </div>
                  ) : null}
                  <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                    <span className="text-[13px] font-semibold text-muted-foreground">{copy.theme}</span>
                    <ThemeToggle />
                  </div>
                </div>
                {user ? (
                  <div className="border-t border-border px-4 py-4">
                    <p className="eyebrow text-muted-foreground">Your account</p>
                    <div className="mt-2 grid grid-cols-2 gap-1">
                      {isPlatformAdmin ? (
                        <Link href="/platform-admin/overview" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-primary transition-colors hover:bg-muted">
                          Platform admin
                        </Link>
                      ) : null}
                      <Link href="/owner/dashboard" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                        {copy.ownerConsole}
                      </Link>
                      <Link href="/account/bookings" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                        My bookings
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="mt-auto space-y-2 border-t border-border p-4">
                {!user && (
                  <>
                    <ButtonLink href="/owner/signup" className="w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setOpen(false)}>
                      Get my turf online
                    </ButtonLink>
                    <div className="grid grid-cols-2 gap-2">
                      <ButtonLink href="/owner/login" variant="outline" className="w-full" onClick={() => setOpen(false)}>
                        Owner sign in
                      </ButtonLink>
                      <ButtonLink href="/login" variant="ghost" className="w-full" onClick={() => setOpen(false)}>
                        Player login
                      </ButtonLink>
                    </div>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <ScrollProgress />
    </header>
  );
}

const FOOTER_COLS: { titleKey: 'owners' | 'bookingHelp' | 'platform'; links: { label: string; href: string }[] }[] = [
  {
    titleKey: 'owners',
    links: [
      { label: 'For turf owners', href: '/for-owners' },
      { label: 'Register a turf', href: '/owner/signup' },
      { label: 'Owner sign-in', href: '/owner/login' },
      { label: 'Interactive demo', href: '/demo-website' },
      { label: 'Commission vs flat fee', href: '/compare/commission-vs-flat-fee' },
      { label: 'BookTurfly vs Playo', href: '/vs/playo' },
      { label: 'BookTurfly vs Hudle', href: '/vs/hudle' },
      { label: 'Turf software by city', href: '/turf-booking-software' },
      { label: 'Free owner tools', href: '/tools' },
    ],
  },
  {
    titleKey: 'bookingHelp',
    links: [
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Find my booking', href: '/booking/lookup' },
      { label: 'For players', href: '/for-players' },
      { label: 'Owner guides & blog', href: '/blog' },
      { label: 'FAQ', href: '/faq' },
    ],
  },
  {
    titleKey: 'platform',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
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
    <footer className="relative mt-auto overflow-hidden border-t border-border bg-card">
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
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary lg:min-h-0 lg:py-1"
              >
                <MessageCircle className="size-3.5 shrink-0 text-primary" aria-hidden />
                <span>WhatsApp BookTurfly</span>
              </a>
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
      <div className="container-wide relative z-10 border-t border-border bg-card py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-5">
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
