import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { CookiePreferences } from '@/components/consent/CookiePreferences';
import { getGuardContext } from '@/lib/auth/guards';
import { buttonVariants } from '@/components/ui/Button';

export const metadata: Metadata = {
  title: 'Cookie notice and preferences',
  description: 'How BookTurfly uses essential, analytics and marketing storage, and how to change your choices.',
  alternates: { canonical: '/cookies' },
  openGraph: {
    title: 'Cookie notice and preferences',
    description: 'How BookTurfly uses essential, analytics and marketing storage, and how to change your choices.',
    url: '/cookies',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/turfly-og.png'] },
  robots: { index: true, follow: true },
};

export default async function CookiesPage() {
  const ctx = await getGuardContext();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicNavbar user={ctx.user} />
      <main id="main-content" className="container-wide w-full max-w-3xl flex-1 py-12 sm:py-16">
        <p className="eyebrow text-primary">Platform policy</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Cookies, storage and your choices</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          BookTurfly keeps the minimum needed to sign you in, hold a slot, and protect the platform. We do not sell personal data, and UX analytics never runs on login, OTP, payment, checkout, booking-pass, owner, or admin screens.
        </p>

        <div className="mt-8">
          <CookiePreferences />
        </div>

        <section className="mt-10 border-t border-border pt-6">
          <h2 className="font-display text-lg font-bold">What is stored</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead><tr className="border-b border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground"><th className="py-2 pr-3">Storage</th><th className="py-2 pr-3">Purpose</th><th className="py-2 pr-3">Duration</th><th className="py-2">Choice</th></tr></thead>
              <tbody className="divide-y divide-border">
                <tr><td className="py-3 pr-3 font-bold">Supabase session cookies</td><td className="py-3 pr-3 text-muted-foreground">Sign-in, refresh tokens and callback verification</td><td className="py-3 pr-3 text-muted-foreground">Session / refresh window</td><td className="py-3 text-muted-foreground">Essential</td></tr>
                <tr><td className="py-3 pr-3 font-bold"><code>tf_consent</code></td><td className="py-3 pr-3 text-muted-foreground">Remembers these preferences</td><td className="py-3 pr-3 text-muted-foreground">180 days</td><td className="py-3 text-muted-foreground">Essential</td></tr>
                <tr><td className="py-3 pr-3 font-bold"><code>tf_attr</code></td><td className="py-3 pr-3 text-muted-foreground">Campaign source / referrer host, when marketing is allowed</td><td className="py-3 pr-3 text-muted-foreground">30 days</td><td className="py-3 text-muted-foreground">Optional</td></tr>
                <tr><td className="py-3 pr-3 font-bold">Privacy-first RUM &amp; Clarity</td><td className="py-3 pr-3 text-muted-foreground">Aggregate Core Web Vitals and public landing-page usability insights (never loaded on auth, OTP, checkout, booking-pass, owner, or admin screens)</td><td className="py-3 pr-3 text-muted-foreground">Session / request</td><td className="py-3 text-muted-foreground">Public pages only</td></tr>
                <tr><td className="py-3 pr-3 font-bold">PWA cache</td><td className="py-3 pr-3 text-muted-foreground">Offline shell and public assets; never private dashboards</td><td className="py-3 pr-3 text-muted-foreground">Versioned</td><td className="py-3 text-muted-foreground">Functional</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8 border-t border-border pt-6">
          <h2 className="font-display text-lg font-bold">Your choices</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            You can accept, reject or change optional storage above. Rejecting analytics never blocks browsing, booking or owner tools. For access, correction or erasure, use the verified account or booking token and contact support. Financial records may be retained where law requires it.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/privacy" className={buttonVariants({ variant: 'outline' })}>Privacy notice</Link>
            <Link href="/contact" className={buttonVariants({ variant: 'ghost' })}>Contact support</Link>
          </div>
        </section>
        <p className="mt-6 text-[11px] text-muted-foreground">Last updated 6 December 2026. Published by BookTurfly (bookturfly.in).</p>
      </main>
      <PublicFooter />
    </div>
  );
}
