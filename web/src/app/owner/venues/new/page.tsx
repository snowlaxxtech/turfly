import { redirect } from 'next/navigation';
export default function NewVenueRedirect() { redirect('/owner/onboarding?new=1'); }
