import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { breadcrumbJsonLd } from '@/lib/seo';
import { SITE_CONFIG } from '@/lib/site-config';

export type LegalKind = 'privacy' | 'terms' | 'refund' | 'grievance';

const LEGAL_PATHS: Record<LegalKind, string> = {
  privacy: '/privacy',
  terms: '/terms',
  refund: '/refund',
  grievance: '/grievance',
};

const COPY: Record<LegalKind, { title: string; intro: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: 'Privacy policy',
    intro: 'How BookTurfly collects, uses, stores, and protects account, venue, Google Sign-In, and booking data under the Digital Personal Data Protection Act, 2023.',
    sections: [
      {
        heading: 'What we collect',
        body: 'Account name, email address, profile picture (if you sign in with Google), verified mobile number, venue and court details, booking contact details you provide, payment references returned by the payment provider, support messages, and security/audit events. BookTurfly does not store card numbers, UPI PINs, bank passwords, or merchant provider secrets in plain text.',
      },
      {
        heading: 'Google Sign-In & OAuth Data',
        body: `When you choose to sign in with Google on BookTurfly, we request only your basic Google profile information (name, email address, and profile picture) via standard OpenID Connect (openid, email, and profile) scopes. We use this data solely to create, authenticate, and maintain your BookTurfly account so venue owners can manage turf calendars and players can view booking history and receive booking confirmations. BookTurfly does not sell, rent, or share Google user data with third parties for advertising or marketing, and adheres to the Google API Services User Data Policy, including the Limited Use requirements. You may revoke Google Sign-In access at any time from your Google Account security settings or request full account and data deletion by emailing ${SITE_CONFIG.businessEmail}.`,
      },
      {
        heading: 'Why we use it',
        body: 'To create and secure your BookTurfly account, publish venue booking websites, take and manage turf bookings, prevent fraud and double bookings, provide customer support, meet accounting and legal obligations, and send booking confirmations and service notifications you request. We process this data for the purposes you request or authorise, and for legitimate uses permitted under the DPDP Act, 2023.',
      },
      {
        heading: 'Who processes it',
        body: 'BookTurfly uses infrastructure and communication providers for hosting, database, authentication, storage, email/SMS, and venue-configured payment gateways. These processors act on documented instructions and under contract. Venue owners can see the booking details needed to operate their turf. BookTurfly does not sell personal data.',
      },
      {
        heading: 'Purpose and lawful basis',
        body: 'We collect only the data needed for the stated purpose. Account and booking data is processed to deliver the BookTurfly service you request, to comply with applicable law, and for limited legitimate uses such as security and fraud prevention. Optional analytics is controlled via your cookie preferences and never requires sharing personal identity details.',
      },
      {
        heading: 'Retention',
        body: 'We keep account and booking data only as long as needed for the purposes above. Booking and financial records are retained for the period required by Indian tax, accounting, and consumer-protection law. Security and audit logs are kept for a bounded operational period. After the retention period, data is deleted or irreversibly anonymised, subject to legal holds.',
      },
      {
        heading: 'Your rights and data deletion',
        body: `You can request access, correction, erasure, or a copy of your personal data, and you can withdraw consent for optional processing at any time. To request account or data deletion, email ${SITE_CONFIG.businessEmail} from your verified account email, or submit a request via the Grievance & Support page. We confirm requests after verifying identity and explain any financial records that must be retained by law. If you are not satisfied with our response, you may complain to the Data Protection Board of India.`,
      },
      {
        heading: 'Security',
        body: `Access is restricted by role, row-level security, and tenant boundaries across BookTurfly. No system is completely immune to risk; report suspected security issues immediately to ${SITE_CONFIG.businessEmail}.`,
      },
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'These terms explain the relationship between BookTurfly, venue owners, and players using the venue booking websites that BookTurfly provides.',
    sections: [
      {
        heading: 'Platform role',
        body: 'BookTurfly provides software that gives each venue its own branded booking website and an owner console. BookTurfly does not operate a central player marketplace and is not a party to the turf booking. The venue is the merchant for its bookings and is responsible for the accuracy of its listing, availability, pricing, policies, safety, and the service it provides. A booking confirmation is a contract with the venue, not a guarantee by BookTurfly of the venue\'s performance.',
      },
      {
        heading: 'Accounts',
        body: 'You must provide accurate information, keep credentials secure, and use BookTurfly only for lawful purposes. Owner accounts must verify the mobile number required by the product before publishing or accepting online bookings. You are responsible for activity under your account.',
      },
      {
        heading: 'Bookings and prices',
        body: 'Availability and prices are computed from the venue\'s configured rules. The amount shown at checkout is the server-computed amount for that slot. Pay-at-venue is available; online payment is enabled only where the venue payment provider is active. A redirect or link opening is not proof of payment.',
      },
      {
        heading: 'Acceptable use',
        body: 'Do not attempt to access another tenant, scrape private data, abuse slot holds or promotions, upload malicious files, impersonate another business, or use BookTurfly for phishing, fraud, or unlawful discrimination. We may suspend accounts or listings to protect users and the platform.',
      },
      {
        heading: 'Taxes and invoices',
        body: 'Prices shown by a venue are set by that venue. GST treatment and tax invoices are the responsibility of the venue or the billing entity named on the invoice. BookTurfly subscription fees, where charged, are billed separately with the applicable GST invoice issued by the billing entity named on the invoice.',
      },
      {
        heading: 'Liability and changes',
        body: 'To the extent permitted by law, BookTurfly is not liable for indirect losses caused by a venue\'s acts, omissions, weather, safety incidents, or force majeure. We may update these terms and will publish the current version on this page. Mandatory consumer rights are not excluded.',
      },
    ],
  },
  refund: {
    title: 'Cancellation and refunds',
    intro: 'Each venue sets its cancellation window and refund percentage. The policy shown on the venue page before booking applies; venue-specific terms are also recorded with the booking where supported.',
    sections: [
      {
        heading: 'Pay at venue',
        body: 'If you have not paid the venue, cancelling releases the slot. There is no online refund transaction. Any advance paid directly to the venue must be resolved with that venue.',
      },
      {
        heading: 'Online payments',
        body: 'Online payments are available only when a venue\'s payment provider is active. Approved refunds are sent back through the original provider and can take the provider\'s stated settlement time. A cancellation is not a completed refund until the provider confirms it.',
      },
      {
        heading: 'Late cancellations and no-shows',
        body: 'Cancellations inside the venue\'s cut-off window, no-shows, and missed slots may not be refundable. Rain, safety, and force-majeure handling follows the venue\'s published rain policy and applicable consumer law.',
      },
      {
        heading: 'How to cancel',
        body: 'Open Account then My bookings and choose Cancel, or use the secure pass link from your confirmation. If the action is unavailable, contact the venue or BookTurfly support with your booking reference.',
      },
      {
        heading: 'GST and invoices',
        body: 'A refund adjusts the underlying booking amount, not an automatically issued tax invoice. Applicable GST credit notes and tax invoices are issued by the billing entity named on the invoice.',
      },
    ],
  },
  grievance: {
    title: 'Grievance and support',
    intro: 'Use this route for booking, venue, privacy, Google account data deletion, or platform complaints. Please include the booking reference, venue name, and a clear description without passwords, OTPs, or full card details.',
    sections: [
      {
        heading: 'Grievance officer & entity details',
        body: `Entity: ${SITE_CONFIG.legalEntityName} (${SITE_CONFIG.brandDomain}). Grievance contact: ${SITE_CONFIG.grievanceOfficerName}. Registered office: ${SITE_CONFIG.registeredAddress}. Email: ${SITE_CONFIG.businessEmail}. Phone / WhatsApp: ${SITE_CONFIG.businessPhoneDisplay}. Jurisdiction: India.`,
      },
      {
        heading: 'Response timelines',
        body: 'We aim to acknowledge a grievance within 2 business days and resolve it within 15 business days, or explain why additional time is needed. Data-principal and deletion requests under the DPDP Act, 2023 follow the same route and timelines, subject to identity verification.',
      },
      {
        heading: 'Open a support request',
        body: 'Signed-in customers and venue owners can open a support request from Account then Support, or email us directly with the relevant booking or venue reference.',
      },
      {
        heading: 'Data rights',
        body: `For access, correction, erasure, or consent withdrawal (including Google Sign-In data deletion), email ${SITE_CONFIG.businessEmail} from your verified account email so we can confirm identity. Legal retention obligations may limit deletion of financial records.`,
      },
      {
        heading: 'Escalation',
        body: 'If a support issue is unresolved, ask for it to be escalated to the grievance officer. If you are not satisfied after our response, you may complain to the Data Protection Board of India for personal-data matters, or use the consumer grievance route available to you.',
      },
    ],
  },
};

export function LegalDocument({ kind }: { kind: LegalKind }) {
  const copy = COPY[kind];
  return (
    <>
      {copy.sections.map((section) => (
        <section key={section.heading} className="border-t border-border pt-6 first:border-0 first:pt-0">
          <h2 className="font-display text-lg font-bold text-foreground">{section.heading}</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">{section.body}</p>
        </section>
      ))}
    </>
  );
}

export async function LegalPage({ kind }: { kind: LegalKind }) {
  const copy = COPY[kind];
  const ctx = await getGuardContext();
  const breadcrumb = JSON.stringify(breadcrumbJsonLd(LEGAL_PATHS[kind])).replace(/</g, '\\u003c');
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumb }} />
      <PublicNavbar user={ctx.user} />
      <main id="main-content" className="container-wide w-full max-w-3xl flex-1 py-12 sm:py-16">
        <p className="eyebrow text-primary">BookTurfly policy</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{copy.title}</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">{copy.intro}</p>
        <div className="mt-8 space-y-6">
          <LegalDocument kind={kind} />
        </div>
        <div className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
          <Link href="/contact" className={cn(buttonVariants({ variant: 'default' }))}>Contact support</Link>
          <Link href="/" className={cn(buttonVariants({ variant: 'outline' }))}>Back to BookTurfly</Link>
        </div>
        <p className="mt-6 text-[11px] text-muted-foreground">
          Last updated 9 December 2026. Published by {SITE_CONFIG.legalEntityName} ({SITE_CONFIG.brandDomain}) · {SITE_CONFIG.registeredAddress}.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}

export function legalMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/brand/turfly-og.png'] },
  };
}
