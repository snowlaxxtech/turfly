import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata(
  'Grievance & DPDP Support Desk',
  'Submit booking, venue, privacy, or Google account data deletion requests to the BookTurfly grievance officer.',
  '/grievance'
);
export const revalidate = 3600;

export default function GrievancePage() {
  return <LegalPage kind="grievance" />;
}
