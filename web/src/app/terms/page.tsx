import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata(
  'Terms of Use for Venue Owners & Players',
  'Rules for using BookTurfly turf booking websites, slot holds, direct UPI payouts, and the owner operations console.',
  '/terms'
);
export const revalidate = 3600;

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
