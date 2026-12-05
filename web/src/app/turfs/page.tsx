import { redirect } from 'next/navigation';

export const metadata = { title: 'Browse turfs', robots: { index: false, follow: false } };

export default function TurfsPage() {
  redirect('/for-players');
}
