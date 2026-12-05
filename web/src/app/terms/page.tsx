import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata('Terms of use', 'The rules for using the BookTurfly venue website software and owner console.', '/terms');
export const dynamic = 'force-dynamic';

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
