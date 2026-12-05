import AuthForm from '@/components/common/AuthForm';

export const metadata = { robots: { index: false, follow: false }, title: 'Sign up' };
export const maxDuration = 30;

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm variant="customer-signup" next={next} />;
}
