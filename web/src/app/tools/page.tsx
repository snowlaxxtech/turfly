import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calculator, Check, MessageCircle, QrCode } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd } from '@/lib/seo';

const TITLE = 'Free tools for turf owners';
const DESCRIPTION =
  'Three free BookTurfly tools for venue owners: a WhatsApp slot availability message generator, a turf pricing and break-even calculator, and a Google review QR poster generator. All run in your browser without an account.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/tools' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/tools',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
  robots: { index: true, follow: true },
};

const TOOLS = [
  {
    href: '/tools/whatsapp-slot-generator',
    icon: MessageCircle,
    cta: 'Open WhatsApp generator',
    title: 'WhatsApp slot broadcast generator',
    summary:
      'Select your open slots from 6 AM to 11 PM, set day and floodlight rates, and copy or open a clean WhatsApp message in one tap.',
    highlights: [
      'Groups daytime and evening floodlight rates automatically',
      'Adds your direct booking link at the bottom',
      'One-tap copy or open directly in WhatsApp',
    ],
    note: 'Formats your message text locally; pair with your live BookTurfly link to prevent double bookings.',
  },
  {
    href: '/tools/turf-pricing-calculator',
    icon: Calculator,
    cta: 'Open pricing calculator',
    title: 'Turf pricing & break-even calculator',
    summary:
      'Plug in your courts, operating hours, hourly rates, and monthly fixed costs to see the exact occupancy needed to break even.',
    highlights: [
      'Instant monthly gross potential and target revenue',
      'Shows break-even hours against available court-hours',
      'Compare weekday and prime floodlight rates side by side',
    ],
    note: 'Pure arithmetic for planning; excludes GST, variable costs, and weather closures.',
  },
  {
    href: '/tools/review-qr',
    icon: QrCode,
    cta: 'Create review QR poster',
    title: 'Google review QR poster generator',
    summary:
      'Turn your Google Business review link or Place ID into a sharp, print-ready PNG QR code for your counter, gate, or dugout.',
    highlights: [
      'Works with Google review URLs or a Google Place ID',
      'Generates a high-resolution PNG right in your browser',
      'Opens Google directly with zero middleman redirect',
    ],
    note: 'Scan and test your printed QR code on a phone before placing it at the turf counter.',
  },
];

export default async function ToolsPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-border bg-background py-14 sm:py-20">
          <div className="container-wide max-w-5xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Free owner tools
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-foreground sm:text-5xl">
              Three practical tools for{' '}
              <span className="font-serif font-normal italic text-primary">turf owners.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              No signup, no watermarks, and nothing stored on our servers. Pick a tool below and run it directly in your browser.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-foreground/80">
              {['No account required', 'Runs locally in browser', 'Free forever'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" aria-hidden />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="grid gap-6 lg:grid-cols-3">
            {TOOLS.map((tool) => (
              <article
                key={tool.href}
                className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                    <tool.icon className="size-5" aria-hidden />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                    Free tool
                  </span>
                </div>

                <h2 className="mt-5 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-foreground">
                  {tool.title}
                </h2>
                <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{tool.summary}</p>

                <ul className="mt-5 space-y-2 border-t border-border pt-4">
                  {tool.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs leading-5 text-foreground/85">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-4 text-[11px] leading-5 text-muted-foreground">{tool.note}</p>

                <div className="mt-auto pt-6">
                  <Link
                    href={tool.href}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {tool.cta} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-3xl bg-[#0F172A] p-7 text-white sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-9">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                Ready for live 24/7 bookings instead of manual WhatsApp replies?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Launch your branded booking website with 10-minute UPI holds, walk-in calendar, and 0% booking commission.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3 sm:mt-0 sm:shrink-0">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Get my turf online <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/#live-preview"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Live preview
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
