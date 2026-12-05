import AuthForm from '@/components/common/AuthForm';

export const metadata = { robots: { index: false, follow: false }, title: 'Log in' };

export default function AuthLoginAlias() {
  return <AuthForm variant="customer-login" />;
}
