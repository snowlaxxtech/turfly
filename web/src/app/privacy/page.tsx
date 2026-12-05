import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata(
  'Privacy policy',
  'How BookTurfly collects, uses, and protects account, Google Sign-In, venue, and booking data.',
  '/privacy'
);
export const dynamic = 'force-dynamic';

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
