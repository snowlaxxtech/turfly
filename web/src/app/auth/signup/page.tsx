import AuthForm from '@/components/common/AuthForm';

export const metadata = { robots: { index: false, follow: false }, title: 'Sign up' };

export default function AuthSignupAlias() {
  return <AuthForm variant="customer-signup" />;
}
