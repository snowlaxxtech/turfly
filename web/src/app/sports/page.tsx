import { redirect } from 'next/navigation';

export const metadata = { title: 'Sports guide', robots: { index: false, follow: false } };

export default function SportsPage() {
  redirect('/for-players');
}
