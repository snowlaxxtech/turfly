import { redirect } from 'next/navigation';

export default function PublicOnboardingRedirect() {
  redirect('/owner/onboarding');
}
