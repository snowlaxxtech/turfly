import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { NotificationForm } from '@/components/account/AccountForms';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const user = await requireUser('/account/notifications');
  const supabase = await supabaseServerReadClient();
  const { data: profile } = await supabase.from('profiles').select('booking_updates, email_updates, marketing_consent').eq('id', user.id).maybeSingle();
  const prefs = (profile as any) || { booking_updates: true, email_updates: true, marketing_consent: false };

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Notifications</h1>
        <p className="mt-1 text-xs text-muted-foreground">Preferences are stored. Automated email/SMS delivery requires provider configuration and is not claimed as active.</p>
      </div>
      <NotificationForm prefs={prefs} />
    </div>
  );
}
