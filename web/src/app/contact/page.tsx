import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import {
  businessEmailHref,
  businessPhoneHref,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';

const TITLE = 'Contact and support';
const DESCRIPTION =
  'Contact BookTurfly by phone, WhatsApp or email, or use the player and venue owner support routes to open a ticket, recover a pass or list your turf.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/contact' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/contact',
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

const PATHS = [
  {
    title: 'For venue owners',
    icon: Building2,
    links: [
      {
        href: '/owner/signup',
        title: 'Launch your turf website',
        detail: 'Create an owner account and build your booking page in minutes.',
      },
      {
        href: '/owner/login',
        title: 'Owner sign-in',
        detail: 'Open the live calendar and payout console for your turf.',
      },
      {
        href: '/#live-preview',
        title: 'Preview your turf site live',
        detail: 'Type your turf name and test all 4 clean booking templates.',
      },
      {
        href: '/for-owners',
        title: 'Why BookTurfly for owners',
        detail: '0% commission math, direct UPI settlement, and caretaker controls.',
      },
    ],
  },
  {
    title: 'For players',
    icon: Users,
    links: [
      {
        href: '/account/bookings',
        title: 'View my bookings',
        detail: 'See your confirmed passes and upcoming match timings.',
      },
      {
        href: '/booking/lookup',
        title: 'Recover a booking pass',
        detail: 'Use the private pass token from your booking confirmation.',
      },
      {
        href: '/account/support',
        title: 'Open a support ticket',
        detail: 'Sign in to message support. Replies appear inside your account.',
      },
      {
        href: '/grievance',
        title: 'Raise a grievance or refund query',
        detail: 'Escalation channel and cancellation policy details.',
      },
    ],
  },
];

export default async function ContactPage() {
  const ctx = await getGuardContext();
  const waUrl = whatsappHref('Hi BookTurfly team, I have a question about BookTurfly.');

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#151817]">
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-[#E4DFD5] bg-[#F7F5F0] py-14 sm:py-20">
          <div className="container-wide max-w-5xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
              Direct contact &amp; support
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-[#151817] sm:text-5xl">
              Talk directly to the{' '}
              <span className="font-serif font-normal italic text-[#14533C]">founder &amp; team.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#525C57]">
              Call, WhatsApp, or email us directly for turf onboarding, custom domain setup, PhonePe/Paytm UPI configuration, or platform support.
            </p>

            {/* Founder identification card */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#C6DFD2] bg-white px-6 py-5 shadow-[0_12px_32px_-24px_rgba(20,30,24,0.18)]">
              <div className="flex items-center gap-3.5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#EEF4F0] text-[#14533C]">
                  <UserCheck className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#14533C]">
                    Platform desk · {SITE_CONFIG.founderRole}
                  </p>
                  <p className="mt-0.5 font-display text-xl font-bold text-[#151817]">
                    {SITE_CONFIG.founderName}
                  </p>
                </div>
              </div>
              <p className="text-xs font-semibold text-[#525C57]">
                {SITE_CONFIG.brandName} ({SITE_CONFIG.brandDomain})
              </p>
            </div>

            {/* 3 Direct contact cards */}
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <a
                href={businessPhoneHref()}
                className="group flex min-h-11 flex-col justify-between rounded-3xl border border-[#E4DFD5] bg-white p-5 transition-colors hover:border-[#14533C]/45"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#14533C]">
                  <Phone className="size-4 shrink-0" aria-hidden />
                  <span>Phone</span>
                </div>
                <p className="mt-3 font-display text-lg font-bold tabular-nums text-[#151817] group-hover:text-[#14533C]">
                  {SITE_CONFIG.businessPhoneDisplay}
                </p>
                <p className="mt-1 text-xs text-[#525C57]">
                  Call for turf setup &amp; onboarding help
                </p>
              </a>

              <a
                href={businessEmailHref('BookTurfly enquiry')}
                className="group flex min-h-11 flex-col justify-between rounded-3xl border border-[#E4DFD5] bg-white p-5 transition-colors hover:border-[#14533C]/45"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#14533C]">
                  <Mail className="size-4 shrink-0" aria-hidden />
                  <span>Email</span>
                </div>
                <p className="mt-3 break-all font-display text-base font-bold text-[#151817] group-hover:text-[#14533C]">
                  {SITE_CONFIG.businessEmail}
                </p>
                <p className="mt-1 text-xs text-[#525C57]">
                  Direct inbox for venue owners &amp; partners
                </p>
              </a>

              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-11 flex-col justify-between rounded-3xl border border-[#14533C] bg-[#14533C] p-5 text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#B7DFCB]">
                    <MessageCircle className="size-4 shrink-0" aria-hidden />
                    <span>Fastest reply</span>
                  </div>
                  <p className="mt-3 font-display text-lg font-bold">Chat on WhatsApp</p>
                  <p className="mt-1 text-xs text-[#FAF8F4]/80">
                    Quick onboarding on {SITE_CONFIG.businessPhoneDisplay}
                  </p>
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="grid gap-6 lg:grid-cols-2">
            {PATHS.map((group) => (
              <div
                key={group.title}
                className="rounded-3xl border border-[#E4DFD5] bg-white p-6 sm:p-7"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                    <group.icon className="size-4" aria-hidden />
                  </span>
                  <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#151817]">
                    {group.title}
                  </h2>
                </div>
                <div className="mt-5 divide-y divide-[#EFEBE2] border-t border-[#EFEBE2]">
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="group flex min-h-11 items-start justify-between gap-4 py-4 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#151817] group-hover:text-[#14533C]">
                          {link.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-[#525C57]">{link.detail}</p>
                      </div>
                      <ArrowUpRight
                        className="mt-1 size-4 shrink-0 text-[#66706A] transition-colors group-hover:text-[#14533C]"
                        aria-hidden
                      />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-3xl border border-[#E4DFD5] bg-white p-6 sm:flex sm:items-start sm:justify-between sm:gap-8 sm:p-7">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#14533C]" aria-hidden />
              <div>
                <h2 className="text-base font-bold text-[#151817]">
                  When writing to support about a booking
                </h2>
                <p className="mt-1.5 max-w-xl text-xs leading-6 text-[#525C57]">
                  Include the turf name, booking date and time, and your booking reference. Never share OTPs, passwords, full card numbers, or UPI PINs with anyone.
                </p>
              </div>
            </div>
            <Link
              href="/faq"
              className="mt-4 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#D8D2C6] px-4 text-xs font-bold text-[#151817] transition-colors hover:border-[#14533C]/40 hover:text-[#14533C] sm:mt-0"
            >
              Read FAQs <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
