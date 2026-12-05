import OwnerSignupForm from '@/components/owner/OwnerSignupForm';

export const metadata = { title: "Let's get your venue online" };
export const maxDuration = 30;

export default async function OwnerSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string; sport?: string; style?: string; plan?: string }>;
}) {
  const sp = await searchParams;
  return (
    <OwnerSignupForm
      initialVenue={typeof sp.venue === 'string' ? sp.venue.trim().slice(0, 60) : ''}
      initialSport={typeof sp.sport === 'string' ? sp.sport.trim().slice(0, 32) : ''}
      initialStyle={typeof sp.style === 'string' ? sp.style.trim().slice(0, 32) : ''}
      initialPlan={sp.plan === 'annual' ? 'annual' : sp.plan === 'monthly' ? 'monthly' : ''}
    />
  );
}
