import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Explore venues',
  robots: { index: false, follow: false },
};

export default function ExplorePage() {
  redirect('/for-players');
}
