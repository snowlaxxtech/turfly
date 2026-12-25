import { redirect } from 'next/navigation';

export const metadata = { title: 'Owner onboarding' };
export const dynamic = 'force-dynamic';

export default function OwnerVerifyMobilePage() {
  // Mobile OTP verification (Truecaller / custom OTP) is disabled for turf owners.
  redirect('/owner/onboarding');
}
