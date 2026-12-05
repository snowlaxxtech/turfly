import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Founder Rescue Console',
  robots: { index: false, follow: false },
};

/**
 * Convenience route that redirects straight into the AAL2-protected
 * platform admin payments and gateway rescue console.
 */
export default function SuperAdminRedirectPage() {
  redirect('/platform-admin/payments');
}
