import { LegalPage, legalMetadata } from '@/components/legal/LegalPage';

export const metadata = legalMetadata(
  'Cancellation & Refund Rules for Bookings',
  'Understand turf booking cancellation windows, Pay-at-Venue releases, online UPI refunds, and GST invoice rules on BookTurfly.',
  '/refund'
);
export const dynamic = 'force-dynamic';

export default function RefundPage() {
  return <LegalPage kind="refund" />;
}
