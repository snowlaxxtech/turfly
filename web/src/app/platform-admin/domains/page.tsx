import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { DomainVerifyForm } from '@/components/admin/AdminForms';
import { isVercelDomainsConfigured } from '@/lib/domains/vercel-domains';

export const metadata = { title: 'Custom domains' };
export const dynamic = 'force-dynamic';

export default async function AdminDomainsPage() {
  const supabase = await supabaseServerReadClient();
  const vercelAutoProvisioned = isVercelDomainsConfigured();
  const { data: domains } = await supabase
    .from('venue_domains')
    .select('id, domain, status, verification_token, created_at, verified_at, venues(name, slug, status)')
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
          {vercelAutoProvisioned
            ? 'Vercel Domains API v10 is active: newly requested and verified venue domains register and issue TLS automatically on Vercel.'
            : 'Vercel Domains API is not configured yet (set VERCEL_API_TOKEN and VERCEL_PROJECT_ID to automate TLS and domain binding). Verify only after the owner points their CNAME/A record.'}
        </p>
        <Badge variant={vercelAutoProvisioned ? 'default' : 'outline'}>
          {vercelAutoProvisioned ? 'Vercel API automated' : 'Manual DNS mode'}
        </Badge>
      </div>
      <div className="space-y-2.5">
        {((domains as any[]) || []).map((d) => (
          <div key={d.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-foreground">
                {d.domain}
                <StatusBadge status={d.status} />
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {d.venues?.name} · /t/{d.venues?.slug} · venue {d.venues?.status?.replace(/_/g, ' ')}
              </p>
              <code className="mt-1 block font-mono text-[9px] text-muted-foreground">TXT _turfly.{d.domain} = {d.verification_token}</code>
            </div>
            <DomainVerifyForm domainId={d.id} status={d.status} />
          </div>
        ))}
        {domains?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No domains requested.</p>}
      </div>
      <p className="text-[10px] text-muted-foreground">
        The middleware resolves only rows with status <strong>verified</strong> and rewrites the host to the venue page. Unknown/pending domains fall through to the normal 404.
      </p>
    </div>
  );
}
