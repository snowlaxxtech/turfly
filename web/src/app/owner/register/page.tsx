import { redirect } from 'next/navigation';

export default function OwnerRegisterRedirect() {
  redirect('/owner/signup');
}
