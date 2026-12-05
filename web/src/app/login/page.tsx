import AuthForm from '@/components/common/AuthForm';

export const metadata = { robots: { index: false, follow: false }, title: 'Log in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm variant="customer-login" next={next} />;
}
