import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata('Grievance and support', 'How to raise a booking, privacy or platform grievance with BookTurfly.', '/grievance');
export const dynamic = 'force-dynamic';

export default function GrievancePage() {
  return <LegalPage kind="grievance" />;
}
