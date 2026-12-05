import { requireUser } from '@/lib/auth/guards';
import ProfileForm from '@/components/account/ProfileForm';

export const metadata = { title: 'Profile' };
export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await requireUser('/account/profile');
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Profile</h1>
        <p className="mt-1 text-xs text-muted-foreground">Used to prefill your bookings and share passes with your squad.</p>
      </div>
      <ProfileForm user={user} />
    </div>
  );
}
