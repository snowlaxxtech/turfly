import { redirect } from 'next/navigation';

export const metadata = { title: 'Browse turfs', robots: { index: false, follow: true } };

export default function TurfsPage() {
  redirect('/venues');
}
