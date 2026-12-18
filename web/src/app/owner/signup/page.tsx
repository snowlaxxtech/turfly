import { redirect } from 'next/navigation';
import OwnerSignupForm from '@/components/owner/OwnerSignupForm';
import { getGuardContext } from '@/lib/auth/guards';

export const metadata = { title: "Let's get your venue online", robots: { index: false, follow: false } };
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export default async function OwnerSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string; sport?: string; style?: string; plan?: string }>;
}) {
  const [sp, ctx] = await Promise.all([searchParams, getGuardContext()]);
  if (ctx.user && ctx.ownerActive) {
    const target = ctx.memberships.length > 0 ? '/owner/onboarding?new=1' : '/owner/onboarding';
    redirect(target);
  }
  return (
    <OwnerSignupForm
      initialVenue={typeof sp.venue === 'string' ? sp.venue.trim().slice(0, 60) : ''}
      initialSport={typeof sp.sport === 'string' ? sp.sport.trim().slice(0, 32) : ''}
      initialStyle={typeof sp.style === 'string' ? sp.style.trim().slice(0, 32) : ''}
      initialPlan={sp.plan === 'annual' ? 'annual' : sp.plan === 'monthly' ? 'monthly' : ''}
    />
  );
}
