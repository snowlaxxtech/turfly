import { redirect } from 'next/navigation';

export default function PastRedirect() {
  redirect('/account/bookings');
}
