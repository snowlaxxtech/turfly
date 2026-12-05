import ForgotPasswordForm from '@/components/common/ForgotPasswordForm';

export const metadata = { robots: { index: false, follow: false }, title: 'Reset password' };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
