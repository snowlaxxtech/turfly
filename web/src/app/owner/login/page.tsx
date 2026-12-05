import AuthForm from '@/components/common/AuthForm';

export const metadata = { title: 'Owner sign-in' };

export default async function OwnerLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm variant="owner-login" next={next} />;
}
