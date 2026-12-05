import Link from 'next/link';
import { getEnv } from '@/lib/env-init';
import { isServiceRoleConfigured } from '@/lib/supabase/admin';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import { PlatformSettingsForm, LifecycleButton } from '@/components/admin/AdminForms';
import { CheckCircle2, XCircle, ExternalLink } from 'lucide-react';

export const metadata = { title: 'Platform settings' };
export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const { supabaseConfigured, paymentConfigured, env } = getEnv();
  const service = isServiceRoleConfigured();
  const supabase = await supabaseServerReadClient();
  const { data: settings } = await supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle();

  const rows = [
    ['Supabase project', supabaseConfigured, 'NEXT_PUBLIC_SUPABASE_URL + anon key'],
    ['Service role (server-only)', service, 'SUPABASE_SERVICE_ROLE_KEY  -  webhooks/ops'],
    ['Online payments', paymentConfigured, `PAYMENT_MODE=${env.PAYMENT_MODE} · provider=${env.PAYMENT_PROVIDER || 'none'}`],
    ['Root domain', Boolean(env.ROOT_DOMAIN), env.ROOT_DOMAIN || 'Set ROOT_DOMAIN for wildcard subdomains'],
    ['Email provider', process.env.EMAIL_PROVIDER === 'resend', 'EMAIL_PROVIDER=resend + RESEND_API_KEY + EMAIL_FROM'],
  ] as const;

  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Database settings are editable and audited; secrets are never displayed.</p>

      <section>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Operating settings</h2>
        <PlatformSettingsForm settings={settings} />
        <div className="mt-3"><LifecycleButton /></div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Lifecycle moves expired subscriptions to past_due → suspended → expired using the grace days above. It never deletes bookings.
          Schedule the same RPC with the service role for automation.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Environment status</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {rows.map(([label, ok, hint]) => (
              <li key={label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-foreground">{label}</p>
                  <p className="text-[10px] text-muted-foreground">{hint}</p>
                </div>
                <span className="inline-flex items-center gap-1.5">
                  {ok ? <CheckCircle2 className="size-4 text-primary" /> : <XCircle className="size-4 text-amber-500" />}
                  <Badge variant={ok ? 'default' : 'warn'}>{ok ? 'configured' : 'missing'}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <p className="font-bold text-foreground">Manual actions live outside the app</p>
        <p className="mt-1">DNS/SSL, Razorpay KYC and subscription billing are documented, human-approved steps.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <span className="font-mono text-[10px] text-muted-foreground">docs/LAUNCH_CHECKLIST.md</span>
          <Link href="/for-owners" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">Plans page <ExternalLink className="size-3" /></Link>
          <Link href="/platform-admin/domains" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">Custom domains <ExternalLink className="size-3" /></Link>
        </div>
      </div>
    </div>
  );
}
