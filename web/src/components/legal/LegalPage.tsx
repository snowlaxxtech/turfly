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
    title: 'Privacy notice',
    intro: 'How Turfly handles account, venue and booking data under the Digital Personal Data Protection Act, 2023. This notice is product-ready and remains subject to legal review before a paid public launch.',
    sections: [
      { heading: 'What we collect', body: 'Account name, email, verified mobile, venue and court details, booking contact details you provide, payment references returned by the provider, support messages and security/audit events. We do not store card numbers, UPI PINs, bank passwords or provider secrets.' },
      { heading: 'Why we use it', body: 'To create and secure your account, publish venue pages, take and manage bookings, prevent fraud and abuse, provide support, meet accounting and legal obligations, and send service notifications you request. We process this data for the purposes you request or authorise, and for legitimate uses permitted by the DPDP Act, 2023.' },
      { heading: 'Who processes it', body: 'Turfly uses infrastructure and communication providers for hosting, database, authentication, storage, email/SMS and payments where configured. These processors act on documented instructions and under contract. Venue owners can see the booking details needed to run their venue. We do not sell personal data.' },
      { heading: 'Purpose and lawful basis', body: 'We collect only the data needed for the stated purpose. Account and booking data is processed to perform the service you request, to comply with law, and for limited legitimate uses such as security and fraud prevention. Optional analytics is processed only after you consent, and you can withdraw that consent at any time without affecting essential service use.' },
      { heading: 'Retention', body: 'We keep account and booking data only as long as needed for the purposes above. Booking and financial records are retained for the period required by tax, accounting and consumer-protection law. Security and audit logs are kept for a bounded operational period. After the retention period, data is deleted or irreversibly anonymised, subject to legal holds.' },
      { heading: 'Your rights and withdrawal', body: 'You can request access, correction, erasure or a copy of your personal data, and you can withdraw consent for optional processing at any time. Use the verified account or booking contact so we can confirm identity before acting. Withdrawing consent does not affect processing already carried out, and legal retention obligations may limit deletion of financial records.' },
      { heading: 'Deletion and grievance route', body: 'To request deletion, use the grievance route with your verified account reference. We will confirm the request and explain any records that must be retained by law. If you are not satisfied with our response, you may complain to the Data Protection Board of India. Grievance contact details are published on the grievance page and marked as placeholders until appointed.' },
      { heading: 'Security and retention', body: 'Access is restricted by role and tenant. We keep data only as long as needed for the purposes above, then delete or anonymise it subject to legal holds. No system is perfectly secure; report suspected issues through the security contact or support route immediately.' },
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'These terms explain the relationship between Turfly, venue owners and players using the venue booking websites that Turfly provides.',
    sections: [
      { heading: 'Platform role', body: 'Turfly provides software that gives each venue its own branded booking website and an owner console. Turfly does not operate a central player marketplace and is not a party to the booking. The venue is the merchant for its bookings and is responsible for the accuracy of its listing, availability, pricing, policies, safety and the service it provides. A booking confirmation is a contract with the venue, not a guarantee by Turfly of the venue\'s performance.' },
      { heading: 'Accounts', body: 'You must provide accurate information, keep credentials secure and use the platform only for lawful purposes. Owner accounts must verify the mobile number required by the product before publishing or accepting online bookings. You are responsible for activity under your account.' },
      { heading: 'Bookings and prices', body: 'Availability and prices are computed from the venue\'s configured rules. The amount shown at checkout is the server-computed amount for that slot. Pay-at-venue is available; online payment is enabled only where the venue provider is active. A redirect or link opening is not proof of payment.' },
      { heading: 'Acceptable use', body: 'Do not attempt to access another tenant, scrape private data, abuse holds or promotions, upload malicious files, impersonate another business, or use the platform for phishing, fraud or unlawful discrimination. We may suspend accounts or listings to protect users and the platform.' },
      { heading: 'Taxes and invoices', body: 'Prices shown by a venue are set by that venue. GST treatment and tax invoices are the responsibility of the venue or the billing entity named on the invoice. Turfly platform fees, where charged, are billed separately with the applicable GST invoice. PLACEHOLDER_GSTIN and PLACEHOLDER_BILLING_ENTITY_DETAILS must be completed before paid billing starts.' },
      { heading: 'Liability and changes', body: 'To the extent permitted by law, Turfly is not liable for indirect losses caused by a venue\'s acts, omissions, weather, safety incidents or force majeure. We may update these terms and will publish the current version on this page. Mandatory consumer rights are not excluded.' },
    ],
  },
  refund: {
    title: 'Cancellation and refunds',
    intro: 'Each venue sets its cancellation window and refund percentage. The policy shown on the venue page before booking applies; venue-specific terms are also recorded with the booking where supported.',
    sections: [
      { heading: 'Pay at venue', body: 'If you have not paid the venue, cancelling releases the slot. There is no online refund transaction. Any advance paid directly to the venue must be resolved with that venue.' },
      { heading: 'Online payments', body: 'Online payments are available only when a venue\'s payment provider is active. Approved refunds are sent back through the original provider and can take the provider\'s stated settlement time. A cancellation is not a completed refund until the provider confirms it.' },
      { heading: 'Late cancellations and no-shows', body: 'Cancellations inside the venue\'s cut-off window, no-shows and missed slots may not be refundable. Rain, safety and force-majeure handling follows the venue\'s published rain policy and applicable consumer law.' },
      { heading: 'How to cancel', body: 'Open Account then My bookings and choose Cancel, or use the secure pass link from your confirmation. If the action is unavailable, contact the venue or Turfly support with your booking reference.' },
      { heading: 'GST and invoices', body: 'A refund adjusts the underlying booking amount, not an automatically issued tax invoice. GST credit notes and invoices are issued by the billing entity named on the invoice. PLACEHOLDER_GSTIN and PLACEHOLDER_BILLING_ENTITY_DETAILS must be completed before paid billing starts.' },
    ],
  },
  grievance: {
    title: 'Grievance and support',
    intro: 'Use this route for booking, venue, privacy or platform complaints. Please include the booking reference, venue name and a clear description without passwords, OTPs or full card details.',
    sections: [
      { heading: 'Grievance officer', body: `Grievance contact: ${SITE_CONFIG.founderName} (${SITE_CONFIG.founderRole}). Email: ${SITE_CONFIG.businessEmail}. Phone: ${SITE_CONFIG.businessPhoneDisplay}. Registered postal address: PLACEHOLDER_REGISTERED_ADDRESS (to be finalized for legal filings).` },
      { heading: 'Response timelines', body: 'We aim to acknowledge a grievance within PLACEHOLDER_ACKNOWLEDGEMENT_DAYS business days and resolve it within PLACEHOLDER_RESOLUTION_DAYS business days, or explain why more time is needed. Data-principal requests under the DPDP Act, 2023 follow the same route and timelines, subject to identity verification.' },
      { heading: 'Open a support request', body: 'Signed-in customers and owners can open a support request from Account then Support. Include the relevant booking or venue reference so we can route the issue without exposing personal data in public.' },
      { heading: 'Data rights', body: 'For access, correction, erasure or consent withdrawal, state the request clearly and use the same verified account or booking contact so we can confirm identity. Legal retention obligations may limit deletion of financial records.' },
      { heading: 'Escalation', body: 'If a support issue is unresolved, ask for it to be escalated to the grievance officer. If you are not satisfied after our response, you may complain to the Data Protection Board of India for personal-data matters, or use the consumer grievance route available to you.' },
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
        <p className="eyebrow text-primary">Platform policy</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{copy.title}</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">{copy.intro}</p>
        <div className="mt-8 space-y-6">
          <LegalDocument kind={kind} />
        </div>
        <div className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
          <Link href="/account/support" className={cn(buttonVariants({ variant: 'default' }))}>Contact support</Link>
          <Link href="/" className={cn(buttonVariants({ variant: 'outline' }))}>Back to Turfly</Link>
        </div>
        <p className="mt-6 text-[11px] text-muted-foreground">Last updated 12 November 2026. PLACEHOLDER fields must be replaced before public launch. This page remains subject to legal review.</p>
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
      images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'Turfly' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/brand/turfly-og.png'] },
  };
}
