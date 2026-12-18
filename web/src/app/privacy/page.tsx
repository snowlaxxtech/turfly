import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata(
  'Privacy Policy & DPDP Data Protection',
  'How BookTurfly collects, uses, and protects account, Google Sign-In, venue, and booking data under India DPDP rules.',
  '/privacy'
);
export const dynamic = 'force-dynamic';

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
