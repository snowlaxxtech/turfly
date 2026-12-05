import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata('Cancellation and refunds', 'How cancellation windows and refunds work for BookTurfly bookings.', '/refund');
export const dynamic = 'force-dynamic';

export default function RefundPage() {
  return <LegalPage kind="refund" />;
}
