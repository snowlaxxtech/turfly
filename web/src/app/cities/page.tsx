import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Cities and coverage',
  robots: { index: false, follow: false },
};

export default function CitiesPage() {
  redirect('/for-players');
}
